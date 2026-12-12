"""Đọc lịch sử hội thoại và đọc/tạo lại báo cáo từ dữ liệu đã lưu."""

from typing import Annotated

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy.exc import ArgumentError, InterfaceError, OperationalError, TimeoutError

from src.api.session_budget import CONFLICT, ERRORS, Actor, SessionId, api_transaction, require_session
from src.models.schemas import ReportRead, SessionHistoryItem, SessionMessagesRead, SessionStatus
from src.services import session_store
from src.services.session_reports import (
    EmptyTranscriptError,
    ExtractionError,
    ReportPendingError,
    generate_report,
    messages_for_session,
)

router = APIRouter(prefix="/sessions", tags=["Sessions"])


@router.get(
    "",
    summary="Lấy danh sách lịch sử các phiên thảo luận",
    response_model=list[SessionHistoryItem],
    responses=ERRORS,
)
def list_sessions_endpoint(
    actor: Actor,
    status: Annotated[
        SessionStatus | None,
        Query(description="Lọc theo trạng thái phiên (created, running, completed, stopped_user, stopped_budget, failed)."),
    ] = None,
    q: Annotated[
        str | None,
        Query(max_length=120, description="Tìm kiếm theo tên sản phẩm (không phân biệt hoa thường)."),
    ] = None,
    limit: Annotated[int, Query(ge=1, le=200, description="Số bản ghi tối đa trả về (mặc định 50).")] = 50,
    offset: Annotated[int, Query(ge=0, description="Vị trí phân trang (mặc định 0).")] = 0,
) -> list[SessionHistoryItem]:
    """Trả danh sách lịch sử các phiên thảo luận của người dùng hiện tại, sắp xếp mới nhất lên đầu."""
    with api_transaction(actor) as conn:
        return session_store.list_sessions(conn, actor, status=status, q=q, limit=limit, offset=offset)


@router.get(
    "/{id}/messages",
    summary="Lấy lịch sử hội thoại và tiến độ token (polling)",
    response_model=SessionMessagesRead,
    responses=ERRORS,
)
def messages(id: SessionId, actor: Actor) -> SessionMessagesRead:
    """Trả ảnh chụp đồng bộ gồm trạng thái phiên, token đã dùng và danh sách tin nhắn theo thứ tự vòng thảo luận."""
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
    summary="Lấy hoặc tạo báo cáo phân tích có trích dẫn",
    response_model=ReportRead,
    responses={**ERRORS, 409: CONFLICT, 502: {"description": "Insight Extractor chưa tạo được báo cáo"}},
)
def report(id: SessionId, actor: Actor) -> ReportRead:
    """Trả báo cáo đã lưu của phiên kết thúc (tỷ lệ mua, điểm khen/chê kèm citation, gợi ý Fix-It), hoặc tự trích xuất nếu chưa có."""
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
