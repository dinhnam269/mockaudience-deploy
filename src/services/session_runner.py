"""Worker đồng bộ của BackgroundTasks, lưu tiến độ ở ranh giới từng node LangGraph."""

import logging
from contextlib import closing

from sqlalchemy import text

from src.agents.focus_group_graph import FocusGroupState, focus_group_graph, init_focus_group_state
from src.services.session_reports import (
    EmptyTranscriptError,
    ExtractionError,
    ReportPendingError,
    generate_report,
    messages_for_session,
)
from src.services.session_store import transaction
from src.services.session_usage import SessionUsage

logger = logging.getLogger(__name__)
_INSERT = text("""
    INSERT INTO public.messages (
        session_id, persona_id, persona_name, round_number, content, decision, emotion, retry_count, is_blocked
    )
    VALUES (
        :id, :persona_id, :persona_name, :round_number, :content, :decision, :emotion, :retry_count, :is_blocked
    )
""")


def _pop_pending_interject(session_id: int) -> str | None:
    """Đọc và xóa atomic câu hỏi chen ngang đang chờ cho vòng kế tiếp."""
    with transaction() as conn:
        pending = conn.execute(
            text("SELECT pending_interject FROM public.sessions WHERE id = :id FOR UPDATE"),
            {"id": session_id},
        ).scalar_one_or_none()
        if pending and str(pending).strip():
            conn.execute(
                text("UPDATE public.sessions SET pending_interject = NULL WHERE id = :id"),
                {"id": session_id},
            )
            return str(pending).strip()
        return None


def _initial_state(session_id: int) -> FocusGroupState:
    """Tải dữ liệu đã lưu (bao gồm message cũ nếu resume) và giữ đúng thứ tự persona_ids của phiên."""
    with transaction() as conn:
        row = (
            conn.execute(
                text("""
            SELECT s.rounds, s.estimated_tokens, s.token_used, s.pending_interject,
                   COALESCE(s.persona_ids, c.persona_ids) AS effective_persona_ids,
                   c.*
            FROM public.sessions s
            JOIN public.campaigns c ON c.id = s.campaign_id WHERE s.id = :id
        """),
                {"id": session_id},
            )
            .mappings()
            .one()
        )
        campaign = dict(row)
        # Ưu tiên danh sách nhóm con (3–5 Persona) của Session nếu chạy theo batch; fallback về Campaign.
        session_persona_ids = list(row["effective_persona_ids"])
        campaign["persona_ids"] = session_persona_ids
        speakers = (
            conn.execute(
                text("""
            SELECT p.* FROM unnest(CAST(:ids AS integer[])) WITH ORDINALITY AS chosen(id, pos)
            JOIN public.personas p ON p.id = chosen.id ORDER BY chosen.pos
        """),
                {"ids": session_persona_ids},
            )
            .mappings()
            .all()
        )
        if len(speakers) != len(session_persona_ids):
            raise ValueError("Phiên tham chiếu tới Persona không còn tồn tại.")

        existing_msgs = [msg.model_dump() for msg in messages_for_session(conn, session_id)]
        initial_interject = (row.get("pending_interject") or "").strip() or None
        if initial_interject:
            conn.execute(
                text("UPDATE public.sessions SET pending_interject = NULL WHERE id = :id"),
                {"id": session_id},
            )

        n_speakers = len(speakers)
        done_count = len(existing_msgs)
        start_round = (done_count // n_speakers) + 1
        start_speaker_idx = done_count % n_speakers

        return init_focus_group_state(
            campaign,
            [dict(p) for p in speakers],
            row["rounds"],
            row["estimated_tokens"],
            interject_question=initial_interject,
            current_round=start_round,
            current_speaker_idx=start_speaker_idx,
            messages=existing_msgs,
            token_used=int(row["token_used"] or 0),
            interject_fetcher=lambda: _pop_pending_interject(session_id),
        )


def _record_progress(session_id: int, tokens: int = 0, message: dict | None = None) -> bool:
    """Kiểm tra stop dưới row lock, ghi Message và usage trong cùng transaction."""
    with transaction() as conn:
        session = (
            conn.execute(
                text("""
            SELECT status, token_used, estimated_tokens FROM public.sessions WHERE id = :id FOR UPDATE
        """),
                {"id": session_id},
            )
            .mappings()
            .one()
        )
        status = session["status"]
        if status == "running" and message is not None:
            payload = {**message, "emotion": message.get("emotion", "neutral"), "id": session_id}
            conn.execute(_INSERT, payload)
        used = session["token_used"] + tokens
        if status == "running" and used >= session["estimated_tokens"]:
            status = "stopped_budget"
        if tokens or status != session["status"]:
            # Một call đang bay khi user dừng vẫn phát sinh usage, nhưng message
            # đến muộn không được xuất hiện sau tín hiệu dừng.
            conn.execute(
                text("UPDATE public.sessions SET token_used = :used, status = :status WHERE id = :id"),
                {"id": session_id, "used": used, "status": status},
            )
        if tokens > 0:
            conn.execute(
                text("""
                    UPDATE public.users
                    SET tokens_consumed = tokens_consumed + :tokens
                    WHERE id = (
                        SELECT c.user_id FROM public.campaigns c
                        JOIN public.sessions s ON s.campaign_id = c.id
                        WHERE s.id = :id
                    )
                """),
                {"id": session_id, "tokens": tokens},
            )
        return status == "running"


def _run_turns(session_id: int, state: FocusGroupState) -> None:
    """Stream theo node để ghi cả token retry và toàn bộ message trong mỗi vòng song song."""
    initial_tokens = int(state.get("token_used", 0) or 0)
    recorded_count = len(state.get("messages") or [])
    graph_delta = 0
    accounted = 0
    # Mỗi lượt có moderator + persona và tối đa ba retry. Default recursion_limit
    # của LangGraph không đủ cho 5 Persona x 5 vòng.
    usage = SessionUsage()
    config = {"recursion_limit": 2 * len(state["personas"]) * state["rounds"] * 4 + 2, "callbacks": [usage]}
    with closing(focus_group_graph.stream(state, config=config, stream_mode="updates")) as events:
        try:
            while _record_progress(session_id):
                event = next(events, None)
                if event is None:
                    break
                update = event.get("persona_agent")
                if not update:
                    continue
                graph_delta = max(0, int(update["token_used"]) - initial_tokens)
                # Callback gồm cả judge lớp 2. Graph của TV1 cũng trả usage từ raw
                # message; lấy max để tránh đếm hai lần cùng response của Persona.
                total = max(graph_delta, usage.total)
                messages = update.get("messages") or []
                new_messages = messages[recorded_count:]
                recorded_count = max(recorded_count, len(messages))
                if new_messages:
                    running = True
                    for msg in new_messages[:-1]:
                        running = _record_progress(session_id, 0, msg)
                        if not running:
                            break
                    if running:
                        running = _record_progress(session_id, total - accounted, new_messages[-1])
                        accounted = total
                else:
                    running = _record_progress(session_id, total - accounted, None)
                    accounted = total
                if not running:
                    break
        finally:
            # Schema/guardrail có thể lỗi sau khi provider đã trả token.
            total = max(graph_delta, usage.total)
            if total > accounted:
                _record_progress(session_id, total - accounted)


def run_session(session_id: int) -> None:
    """Giữ nguyên các lượt đã commit và trạng thái stop nếu provider hoặc I/O lỗi."""
    try:
        _run_turns(session_id, _initial_state(session_id))
    except Exception as exc:
        logger.error("Session %s dừng vì %s", session_id, type(exc).__name__)
        _mark_failed(session_id)
    try:
        # Lỗi giữa hai lượt vẫn có transcript hữu ích. Extractor đọc các hàng đã
        # commit và giữ trạng thái failed cho phiên chưa chạy hết.
        generate_report(session_id, from_worker=True)
    except (EmptyTranscriptError, ReportPendingError):
        # Stop trước lượt đầu, hoặc GET đã nhận tạo báo cáo cho phiên vừa dừng.
        return
    except ExtractionError:
        logger.warning("Chưa tạo được report cho session %s; GET có thể thử lại.", session_id)
    except Exception as exc:
        logger.error("Report session %s lỗi %s", session_id, type(exc).__name__)
        _mark_failed(session_id)


def _mark_failed(session_id: int) -> None:
    """Một lỗi đến muộn không được ghi đè lý do dừng đã lưu."""
    with transaction() as conn:
        conn.execute(
            text("UPDATE public.sessions SET status = 'failed' WHERE id = :id AND status = 'running'"),
            {"id": session_id},
        )
