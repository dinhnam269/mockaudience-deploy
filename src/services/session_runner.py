"""Worker đồng bộ của BackgroundTasks, lưu tiến độ ở ranh giới từng node LangGraph."""

import logging
from contextlib import closing

from sqlalchemy import text

from src.agents.focus_group_graph import FocusGroupState, focus_group_graph, init_focus_group_state
from src.services.session_reports import EmptyTranscriptError, ExtractionError, ReportPendingError, generate_report
from src.services.session_store import transaction
from src.services.session_usage import SessionUsage

logger = logging.getLogger(__name__)
_INSERT = text("""
    INSERT INTO public.messages (session_id, persona_id, persona_name, round_number, content, decision, retry_count, is_blocked)
    VALUES (:id, :persona_id, :persona_name, :round_number, :content, :decision, :retry_count, :is_blocked)
""")


def _initial_state(session_id: int) -> FocusGroupState:
    """Tải dữ liệu đã lưu và giữ đúng thứ tự persona_ids khi phân vai."""
    with transaction() as conn:
        row = (
            conn.execute(
                text("""
            SELECT s.rounds, s.estimated_tokens, c.* FROM public.sessions s
            JOIN public.campaigns c ON c.id = s.campaign_id WHERE s.id = :id
        """),
                {"id": session_id},
            )
            .mappings()
            .one()
        )
        campaign = dict(row)
        speakers = (
            conn.execute(
                text("""
            SELECT p.* FROM unnest(CAST(:ids AS integer[])) WITH ORDINALITY AS chosen(id, pos)
            JOIN public.personas p ON p.id = chosen.id ORDER BY chosen.pos
        """),
                {"ids": campaign["persona_ids"]},
            )
            .mappings()
            .all()
        )
        if len(speakers) != len(campaign["persona_ids"]):
            raise ValueError("Campaign tham chiếu tới Persona không còn tồn tại.")
        return init_focus_group_state(campaign, [dict(p) for p in speakers], row["rounds"], row["estimated_tokens"])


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
            conn.execute(_INSERT, {**message, "id": session_id})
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
        return status == "running"


def _run_turns(session_id: int, state: FocusGroupState) -> None:
    """Stream theo node để ghi cả token retry chưa tạo ra Message."""
    graph_tokens = 0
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
                graph_tokens = update["token_used"]
                # Callback gồm cả judge lớp 2. Graph của TV1 cũng trả usage từ raw
                # message; lấy max để tránh đếm hai lần cùng response của Persona.
                total = max(graph_tokens, usage.total)
                messages = update.get("messages")
                running = _record_progress(session_id, total - accounted, messages[-1] if messages else None)
                accounted = total
                if not running:
                    break
        finally:
            # Schema/guardrail có thể lỗi sau khi provider đã trả token.
            total = max(graph_tokens, usage.total)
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
