"""API đăng ký, đăng nhập và lấy thông tin tài khoản hiện tại."""

from typing import Annotated

from fastapi import APIRouter, Header, HTTPException
from sqlalchemy.exc import ArgumentError, InterfaceError, OperationalError, TimeoutError

from src.models.schemas import AuthResponse, LoginRequest, RegisterRequest, UserRead
from src.services import auth_service

router = APIRouter(prefix="/auth", tags=["Auth"])

_DB_UNAVAILABLE = HTTPException(503, "PostgreSQL tạm thời không khả dụng.")


@router.post("/register", response_model=AuthResponse, status_code=201)
def register(request: RegisterRequest) -> AuthResponse:
    """Đăng ký tài khoản Marketer mới và trả JWT token."""
    try:
        user = auth_service.register_user(
            full_name=request.full_name,
            email=request.email,
            password=request.password,
        )
    except auth_service.EmailAlreadyExistsError as exc:
        raise HTTPException(409, str(exc)) from exc
    except (ArgumentError, InterfaceError, OperationalError, TimeoutError) as exc:
        raise _DB_UNAVAILABLE from exc

    token = auth_service.create_access_token(int(user.id), user.email, user.role)
    return AuthResponse(access_token=token, user=user)


@router.post("/login", response_model=AuthResponse)
def login(request: LoginRequest) -> AuthResponse:
    """Đăng nhập bằng email + mật khẩu và trả JWT token."""
    try:
        user = auth_service.authenticate_user(email=request.email, password=request.password)
    except (ArgumentError, InterfaceError, OperationalError, TimeoutError) as exc:
        raise _DB_UNAVAILABLE from exc

    if user is None:
        raise HTTPException(401, "Email hoặc mật khẩu không đúng.")

    token = auth_service.create_access_token(int(user.id), user.email, user.role)
    return AuthResponse(access_token=token, user=user)


@router.get("/me", response_model=UserRead)
def me(authorization: Annotated[str | None, Header(alias="Authorization")] = None) -> UserRead:
    """Lấy thông tin người dùng đang đăng nhập qua Bearer token."""
    try:
        payload = auth_service.parse_bearer_header(authorization)
    except auth_service.InvalidTokenError as exc:
        raise HTTPException(401, str(exc)) from exc

    if payload is None:
        raise HTTPException(401, "Vui lòng đăng nhập để tiếp tục.")

    try:
        user = auth_service.get_user_by_id(int(payload["sub"]))
    except (ArgumentError, InterfaceError, OperationalError, TimeoutError) as exc:
        raise _DB_UNAVAILABLE from exc

    if user is None:
        raise HTTPException(401, "Tài khoản không còn tồn tại.")
    return user
