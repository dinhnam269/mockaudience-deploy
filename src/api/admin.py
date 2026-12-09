"""API quản trị hệ thống (BE-08): bắt buộc vai trò Admin qua JWT hoặc header RBAC."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Path

from src.api.session_budget import ERRORS, api_transaction
from src.models.schemas import AdminMetricsRead, PersonaRead, UserQuotaUpdate, UserRead, UserRole
from src.services import admin_store, auth_service
from src.services.session_store import Viewer

router = APIRouter(prefix="/admin", tags=["Admin"])
ResourceId = Annotated[int, Path(ge=1, le=2_147_483_647, description="ID bản ghi cần thao tác (số nguyên dương >= 1).")]


def require_admin(
    authorization: Annotated[
        str | None,
        Header(
            alias="Authorization",
            description="JWT Bearer token của tài khoản Admin theo dạng 'Bearer <token>' (ưu tiên sử dụng nếu có).",
        ),
    ] = None,
    user_id: Annotated[
        int | None,
        Header(
            alias="X-User-Id",
            ge=1,
            le=2_147_483_647,
            description="ID tài khoản Admin (>= 1), dùng khi kiểm thử nhanh trên Swagger không kèm JWT.",
        ),
    ] = None,
    role: Annotated[
        UserRole | None,
        Header(
            alias="X-User-Role",
            description="Vai trò gửi kèm khi không dùng JWT; bắt buộc là 'admin', nếu khác sẽ bị chặn 403 Forbidden.",
        ),
    ] = None,
) -> Viewer:
    """Xác thực quyền Admin: ưu tiên Bearer JWT; trả 403 nếu không phải admin."""
    if authorization is not None and authorization.strip():
        try:
            payload = auth_service.parse_bearer_header(authorization)
        except auth_service.InvalidTokenError as exc:
            raise HTTPException(401, "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.") from exc
        if payload is None:
            raise HTTPException(401, "Vui lòng đăng nhập bằng tài khoản Admin.")
        actor = Viewer(int(payload["sub"]), payload["role"])
    elif role is not None:
        actor = Viewer(user_id or 1, role)
    else:
        raise HTTPException(401, "Vui lòng đăng nhập bằng tài khoản Admin.")

    if actor.role != "admin":
        raise HTTPException(403, "Chỉ tài khoản Admin mới có quyền truy cập.")
    return actor


AdminActor = Annotated[Viewer, Depends(require_admin)]


@router.get(
    "/personas/pending",
    summary="Lấy danh sách Persona chờ duyệt",
    response_model=list[PersonaRead],
    responses=ERRORS,
)
def get_pending_personas(actor: AdminActor) -> list[PersonaRead]:
    """Lấy danh sách các Persona ở trạng thái 'draft' đang chờ Admin kiểm tra và phê duyệt."""
    with api_transaction(actor) as conn:
        return admin_store.list_pending_personas(conn)


@router.post(
    "/personas/{id}/approve",
    summary="Phê duyệt Persona bản nháp thành công khai",
    response_model=PersonaRead,
    responses=ERRORS,
)
def approve_persona(
    id: Annotated[
        int,
        Path(ge=1, le=2_147_483_647, description="ID của Persona bản nháp cần phê duyệt (số nguyên dương >= 1)."),
    ],
    actor: AdminActor,
) -> PersonaRead:
    """Chuyển trạng thái một Persona từ 'draft' sang 'published' để đưa vào thư viện dùng chung."""
    with api_transaction(actor) as conn:
        approved = admin_store.approve_persona(conn, id)
        if approved is None:
            raise HTTPException(404, "Không tìm thấy Persona.")
        return approved


@router.get(
    "/metrics",
    summary="Xem thống kê chi phí token, độ trễ và Guardrails",
    response_model=AdminMetricsRead,
    responses=ERRORS,
)
def get_metrics(actor: AdminActor) -> AdminMetricsRead:
    """Trả các chỉ số tổng quan (số user, campaign, session, token đã dùng, chi phí, retry và tỷ lệ đạt Guardrails)."""
    with api_transaction(actor) as conn:
        return admin_store.get_admin_metrics(conn)


@router.get(
    "/users",
    summary="Liệt kê toàn bộ tài khoản người dùng",
    response_model=list[UserRead],
    responses=ERRORS,
)
def get_users(actor: AdminActor) -> list[UserRead]:
    """Lấy danh sách toàn bộ tài khoản kèm hạn mức token_quota và lượng token đã tiêu thụ."""
    with api_transaction(actor) as conn:
        return admin_store.list_users(conn)


@router.patch(
    "/users/{id}/quota",
    summary="Cập nhật hạn mức token cho người dùng",
    response_model=UserRead,
    responses=ERRORS,
)
def update_user_quota(
    id: Annotated[
        int,
        Path(ge=1, le=2_147_483_647, description="ID tài khoản người dùng cần chỉnh hạn mức (số nguyên dương >= 1)."),
    ],
    request: UserQuotaUpdate,
    actor: AdminActor,
) -> UserRead:
    """Điều chỉnh hạn mức tiêu thụ token tối đa (token_quota) cho một tài khoản cụ thể."""
    with api_transaction(actor) as conn:
        updated = admin_store.update_user_quota(conn, id, request.token_quota)
        if updated is None:
            raise HTTPException(404, "Không tìm thấy người dùng.")
        return updated
