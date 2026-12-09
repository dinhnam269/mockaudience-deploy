"""API xác nhận chi phí trước khi chạy phiên MockAudience."""

from collections.abc import Iterator
from contextlib import contextmanager
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Body, Depends, Header, HTTPException, Path, Request
from pydantic import BaseModel, Field
from sqlalchemy.engine import Connection
from sqlalchemy.exc import ArgumentError, InterfaceError, OperationalError, TimeoutError

from src.config import get_settings
from src.models.schemas import SessionEstimateRequest, SessionRead, UserRole
from src.services import auth_service, session_store
from src.services.session_store import Viewer

router = APIRouter(prefix="/sessions", tags=["Sessions"])
SessionId = Annotated[int, Path(ge=1, le=2_147_483_647, description="Session ID cần thao tác (số nguyên dương >= 1).")]
ERRORS = {
    401: {"description": "Token không hợp lệ hoặc đã hết hạn"},
    403: {"description": "Sai vai trò"},
    404: {"description": "Không tìm thấy tài nguyên của người dùng"},
    503: {"description": "Dịch vụ tạm thời không khả dụng"},
}
CONFLICT = {"description": "Trạng thái phiên chưa phù hợp"}


def viewer(
    user_id: Annotated[
        int,
        Header(
            alias="X-User-Id",
            ge=1,
            le=2_147_483_647,
            description="ID người dùng (>= 1, mặc định 1), dùng khi không gửi kèm Authorization Bearer token.",
        ),
    ] = 1,
    role: Annotated[
        UserRole,
        Header(
            alias="X-User-Role",
            description="Vai trò người dùng ('marketer' hoặc 'admin', mặc định 'marketer'), dùng khi không gửi JWT.",
        ),
    ] = "marketer",
    authorization: Annotated[
        str | None,
        Header(
            alias="Authorization",
            description="JWT Bearer token theo định dạng 'Bearer <access_token>' (tùy chọn; ưu tiên dùng nếu có).",
        ),
    ] = None,
) -> Viewer:
    """Ưu tiên Bearer token khi có; fallback về X-User-Id/X-User-Role cho Swagger và test cũ."""
    if authorization is not None and authorization.strip():
        try:
            payload = auth_service.parse_bearer_header(authorization)
        except auth_service.InvalidTokenError as exc:
            raise HTTPException(401, "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.") from exc
        if payload is not None:
            return Viewer(int(payload["sub"]), payload["role"])
    return Viewer(user_id, role)


Actor = Annotated[Viewer, Depends(viewer)]


@contextmanager
def api_transaction(actor: Viewer) -> Iterator[Connection]:
    """Kiểm tra header trong DB và chuyển lỗi kết nối thành lỗi API có thể thử lại."""
    try:
        with session_store.transaction() as conn:
            role = session_store.user_role(conn, actor.user_id)
            if role is None:
                raise HTTPException(404, "Không tìm thấy người dùng.")
            if role != actor.role:
                raise HTTPException(403, "Vai trò không khớp với người dùng.")
            yield conn
    except (ArgumentError, InterfaceError, OperationalError, TimeoutError) as exc:
        raise HTTPException(503, "PostgreSQL tạm thời không khả dụng.") from exc


def require_session(conn: Connection, session_id: int, actor: Viewer) -> SessionRead:
    """Ẩn phiên ngoài quyền sở hữu, dùng chung cho cả lệnh ghi và polling."""
    session = session_store.owned_session(conn, session_id, actor)
    if session is None:
        raise HTTPException(404, "Không tìm thấy phiên.")
    return session


@router.post(
    "/estimate",
    summary="Ước tính token & chi phí và tạo phiên mới",
    response_model=SessionRead,
    responses=ERRORS,
)
def estimate(request: SessionEstimateRequest, actor: Actor) -> SessionRead:
    """Tính ước lượng token & chi phí tối đa theo số Persona của Campaign và tạo phiên ở trạng thái 'created'."""
    with api_transaction(actor) as conn:
        session = session_store.estimate_session(conn, request, actor)
        if session is None:
            raise HTTPException(404, "Không tìm thấy Campaign.")
        return session


@router.get(
    "/{id}",
    summary="Xem chi tiết trạng thái và ngân sách phiên",
    response_model=SessionRead,
    responses=ERRORS,
)
def get_session_detail(id: SessionId, actor: Actor) -> SessionRead:
    """Đọc trạng thái, ngân sách ước tính, lượng token đã tiêu thụ và câu hỏi chen ngang đang chờ của một phiên."""
    with api_transaction(actor) as conn:
        return require_session(conn, id, actor)


class ConfirmBudgetRequest(BaseModel):
    """Optional payload cho phép Marketer điều chỉnh trần token tối đa."""

    max_tokens: int | None = Field(
        default=None,
        ge=1,
        description="Trần token tối đa tùy chỉnh (số nguyên >= 1; bỏ trống để giữ mức ước tính ban đầu).",
    )


@router.post(
    "/{id}/confirm-budget",
    summary="Xác nhận ngân sách trước khi chạy phiên",
    response_model=SessionRead,
    responses={**ERRORS, 409: CONFLICT},
)
def confirm_budget(
    id: SessionId,
    actor: Actor,
    request: Annotated[
        ConfirmBudgetRequest | None,
        Body(description="Tùy chọn điều chỉnh trần max_tokens trước khi xác nhận (có thể bỏ trống)."),
    ] = None,
) -> SessionRead:
    """Đánh dấu budget_confirmed = true cho phiên đang ở trạng thái 'created' (bắt buộc trước khi gọi /start)."""
    with api_transaction(actor) as conn:
        session = require_session(conn, id, actor)
        if session.status != "created":
            raise HTTPException(409, "Chỉ xác nhận ngân sách khi phiên chưa chạy.")
        max_tokens = request.max_tokens if request is not None else None
        if max_tokens is not None:
            return session_store.confirm_budget(conn, id, max_tokens=max_tokens)
        return session if session.budget_confirmed else session_store.confirm_budget(conn, id)


@router.post(
    "/{id}/start",
    summary="Bắt đầu chạy phiên thảo luận Focus Group",
    response_model=SessionRead,
    status_code=202,
    responses={**ERRORS, 400: {"description": "Chưa xác nhận ngân sách"}, 409: CONFLICT},
)
def start(id: SessionId, actor: Actor, request: Request, tasks: BackgroundTasks) -> SessionRead:
    """Kích hoạt worker chạy phiên ở chế độ nền (bắt buộc budget_confirmed = true và status = 'created')."""
    with api_transaction(actor) as conn:
        session = require_session(conn, id, actor)
        if not session.budget_confirmed:
            raise HTTPException(400, "Chưa xác nhận ngân sách")
        if session.status != "created":
            raise HTTPException(409, "Phiên đã bắt đầu hoặc đã kết thúc.")
        worker = getattr(request.app.state, "run_session", None)
        if worker is None:
            raise HTTPException(503, "Worker phiên chưa sẵn sàng.")
        if not get_settings().openai_api_key.strip():
            raise HTTPException(503, "Chưa cấu hình model cho phiên.")
        session = session_store.set_running(conn, id)
    tasks.add_task(worker, id)
    return session
