"""Đọc lịch sử hội thoại và đọc/tạo lại báo cáo từ dữ liệu đã lưu."""

from fastapi import APIRouter, HTTPException
from sqlalchemy.exc import ArgumentError, InterfaceError, OperationalError, TimeoutError

from src.api.session_budget import CONFLICT, ERRORS, Actor, SessionId, api_transaction, require_session
from src.models.schemas import ReportRead, SessionMessagesRead
from src.services.session_reports import (
    EmptyTranscriptError,
    ExtractionError,
    ReportPendingError,
    generate_report,
    messages_for_session,
)

router = APIRouter(prefix="/sessions", tags=["Sessions"])


@router.get("/{id}/messages", response_model=SessionMessagesRead, responses=ERRORS)
def messages(id: SessionId, actor: Actor) -> SessionMessagesRead:
    """Status, usage và messages phải phản ánh cùng một thời điểm khi FE polling."""
    with api_transaction(actor) as conn:
        session = require_session(conn, id, actor)
        return SessionMessagesRead(
            status=session.status,
            token_used=session.token_used,
            estimated_tokens=session.estimated_tokens,
            messages=messages_for_session(conn, id),
        )


@router.get(
    "/{id}/report",
    response_model=ReportRead,
    responses={**ERRORS, 409: CONFLICT, 502: {"description": "Insight Extractor chưa tạo được báo cáo"}},
)
def report(id: SessionId, actor: Actor) -> ReportRead:
    """Dùng lại report đã lưu; tạo từ transcript thật nếu phiên kết thúc và chưa có report."""
    with api_transaction(actor) as conn:
        session = require_session(conn, id, actor)
        if session.status in ("created", "running"):
            raise HTTPException(409, "Phiên chưa kết thúc.")
    # Thả row lock trước khi extractor chạy để polling và /stop không bị kẹt.
    try:
        return generate_report(id)
    except ReportPendingError as exc:
        raise HTTPException(409, "Báo cáo đang được tạo. Vui lòng thử lại.") from exc
    except EmptyTranscriptError as exc:
        raise HTTPException(404, "Phiên chưa có tin nhắn để tạo báo cáo.") from exc
    except ExtractionError as exc:
        raise HTTPException(502, "Chưa tạo được báo cáo. Vui lòng thử lại.") from exc
    except (ArgumentError, InterfaceError, OperationalError, TimeoutError) as exc:
        raise HTTPException(503, "PostgreSQL tạm thời không khả dụng.") from exc
