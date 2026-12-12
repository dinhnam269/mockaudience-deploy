"""Tạo một báo cáo cho mỗi phiên từ các Message đã commit, kể cả khi dừng sớm."""

from langchain_core.runnables import RunnableLambda
from sqlalchemy import bindparam, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.engine import Connection

from src.agents.insight_extractor import compute_purchase_metrics, extract_insights
from src.models.schemas import MessageRead, ReportExtracted, ReportRead
from src.services.session_store import transaction
from src.services.session_usage import SessionUsage

_INSERT = text("""
    INSERT INTO public.reports (
        session_id, purchase_intent_rate, decision_breakdown, overall_sentiment, pros, cons, recommended_fixes
    )
    VALUES (:id, :rate, :counts, :overall_sentiment, :pros, :cons, :recommended_fixes) RETURNING *
""").bindparams(*(bindparam(key, type_=JSONB) for key in ("counts", "pros", "cons", "recommended_fixes")))


def _normalize_report_row(row: object) -> ReportRead:
    """Chuẩn hóa row từ DB để các report cũ chưa có recommended_fixes vẫn fallback về []."""
    data = dict(row)  # type: ignore[arg-type]
    if data.get("recommended_fixes") is None:
        data["recommended_fixes"] = []
    return ReportRead.model_validate(data)


class ReportPendingError(Exception):
    """Phiên còn chạy hoặc đã có request khác đang tạo báo cáo."""


class EmptyTranscriptError(Exception):
    """Phiên đã dừng nhưng chưa lưu được lượt nào."""


class ExtractionError(Exception):
    """Extractor của TV1 đã dùng hết số lần thử; GET có thể chạy lại."""


def messages_for_session(conn: Connection, session_id: int) -> list[MessageRead]:
    """ID phân xử thứ tự khi nhiều message có cùng timestamp."""
    rows = conn.execute(
        text("SELECT * FROM public.messages WHERE session_id = :id ORDER BY round_number, created_at, id"),
        {"id": session_id},
    ).mappings()
    return [MessageRead.model_validate(row) for row in rows]


def _store_report(conn: Connection, messages: list[dict], session: dict) -> tuple[ReportRead | None, int]:
    """Giữ toàn bộ transcript cho citation, chỉ lấy quyết định ở vòng cuối để tính %."""
    usage = SessionUsage()
    try:
        # RunnableLambda truyền callbacks đến cả các lần retry bên trong extractor của TV1.
        result = RunnableLambda(extract_insights).invoke(messages, config={"callbacks": [usage]})
        insights = ReportExtracted.model_validate(result)
    except Exception:
        return None, usage.total
    tokens = max(result["token_used"], usage.total)
    final = [msg for msg in messages if msg["round_number"] == session["rounds"]]
    rate, counts = compute_purchase_metrics(final)
    row = (
        conn.execute(
            _INSERT, {"id": session["id"], "rate": rate, "counts": counts.model_dump(), **insights.model_dump()}
        )
        .mappings()
        .one()
    )
    return _normalize_report_row(row), tokens


def generate_report(session_id: int, *, from_worker: bool = False) -> ReportRead:
    """Dùng advisory lock theo phiên để polling đồng thời chỉ tính phí một lần."""
    params = {"id": session_id}
    with transaction() as conn:
        # Không giữ row lock của Session trong lúc gọi LLM: /stop vẫn phản hồi được.
        locked = conn.execute(text("SELECT pg_try_advisory_xact_lock(16705, :id)"), params).scalar_one()
        if not locked:
            raise ReportPendingError
        cached = (
            conn.execute(text("SELECT * FROM public.reports WHERE session_id = :id"), params).mappings().one_or_none()
        )
        if cached is not None:
            return _normalize_report_row(cached)
        # Dùng COALESCE(s.persona_ids, c.persona_ids) để phiên con trong batch (3–5 người)
        # tính đúng điều kiện đủ lượt (full = len(messages) == rounds * speakers), không bị
        # so nhầm với tổng 6–15 Persona trên Campaign cha.
        session = dict(
            conn.execute(
                text("""
            SELECT s.*, cardinality(COALESCE(s.persona_ids, c.persona_ids)) AS speakers
            FROM public.sessions s
            JOIN public.campaigns c ON c.id = s.campaign_id WHERE s.id = :id
        """),
                params,
            )
            .mappings()
            .one()
        )
        if session["status"] == "created" or (session["status"] == "running" and not from_worker):
            raise ReportPendingError
        messages = [msg.model_dump() for msg in messages_for_session(conn, session_id)]
        if not messages:
            raise EmptyTranscriptError
        report, tokens = _store_report(conn, messages, session)
        full = len(messages) == session["rounds"] * session["speakers"]
        # /stop có thể vừa thắng race. Giữ nguyên nguyên nhân dừng; chỉ phục hồi
        # failed -> completed khi retry thành công và transcript thực sự đủ lượt.
        conn.execute(
            text("""
            UPDATE public.sessions SET token_used = token_used + :tokens,
                status = CASE WHEN status = 'running' AND token_used + :tokens >= estimated_tokens THEN 'stopped_budget'
                              WHEN status IN ('running', 'failed') AND :success AND :full THEN 'completed'
                              WHEN status = 'running' THEN 'failed' ELSE status END
            WHERE id = :id
        """),
            {**params, "tokens": tokens, "success": report is not None, "full": full},
        )
    if report is None:
        raise ExtractionError
    return report
