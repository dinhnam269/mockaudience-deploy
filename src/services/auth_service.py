"""Dịch vụ xác thực người dùng: hash mật khẩu scrypt, JWT HS256 và truy vấn public.users."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import time
from typing import Any

from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from src.config import get_settings
from src.models.schemas import UserRead, UserRole
from src.services.database import get_postgres_engine

_SCRYPT_N = 16384
_SCRYPT_R = 8
_SCRYPT_P = 1
_SCRYPT_DKLEN = 32
_SALT_BYTES = 16


class InvalidTokenError(ValueError):
    """Token thiếu, sai chữ ký hoặc đã hết hạn."""


class EmailAlreadyExistsError(ValueError):
    """Email đã tồn tại trong bảng public.users."""


def _b64u_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64u_decode(segment: str) -> bytes:
    padding = "=" * (-len(segment) % 4)
    return base64.urlsafe_b64decode(segment + padding)


def hash_password(password: str) -> str:
    """Hash mật khẩu bằng scrypt với salt ngẫu nhiên 16 byte."""
    salt = secrets.token_bytes(_SALT_BYTES)
    dk = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=_SCRYPT_N,
        r=_SCRYPT_R,
        p=_SCRYPT_P,
        dklen=_SCRYPT_DKLEN,
    )
    salt_b64 = base64.b64encode(salt).decode("ascii")
    dk_b64 = base64.b64encode(dk).decode("ascii")
    return f"scrypt${_SCRYPT_N}${_SCRYPT_R}${_SCRYPT_P}${salt_b64}${dk_b64}"


def verify_password(password: str, stored_hash: str | None) -> bool:
    """Kiểm tra mật khẩu thuần với chuỗi hash scrypt đã lưu."""
    if not stored_hash or not stored_hash.startswith("scrypt$"):
        return False
    parts = stored_hash.split("$")
    if len(parts) != 6:
        return False
    try:
        _, n_s, r_s, p_s, salt_b64, dk_b64 = parts
        n, r, p = int(n_s), int(r_s), int(p_s)
        salt = base64.b64decode(salt_b64, validate=True)
        expected = base64.b64decode(dk_b64, validate=True)
        computed = hashlib.scrypt(
            password.encode("utf-8"),
            salt=salt,
            n=n,
            r=r,
            p=p,
            dklen=len(expected),
        )
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(computed, expected)


def create_access_token(user_id: int, email: str, role: UserRole) -> str:
    """Tạo JWT chuẩn HS256 chứa sub, email, role và thời hạn exp."""
    settings = get_settings()
    now = int(time.time())
    exp = now + settings.auth_token_expire_hours * 3600

    header = {"alg": "HS256", "typ": "JWT"}
    payload = {
        "sub": str(user_id),
        "email": email,
        "role": role,
        "iat": now,
        "exp": exp,
    }
    header_seg = _b64u_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    payload_seg = _b64u_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{header_seg}.{payload_seg}".encode("ascii")
    sig = hmac.new(settings.auth_secret_key.encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{header_seg}.{payload_seg}.{_b64u_encode(sig)}"


def decode_access_token(token: str) -> dict[str, Any]:
    """Giải mã và xác thực chữ ký + hạn dùng của JWT HS256."""
    parts = token.split(".")
    if len(parts) != 3 or not all(parts):
        raise InvalidTokenError("Token không đúng định dạng JWT.")
    header_seg, payload_seg, sig_seg = parts
    try:
        header = json.loads(_b64u_decode(header_seg))
        if not isinstance(header, dict) or header.get("alg") != "HS256":
            raise InvalidTokenError("Thuật toán JWT không được hỗ trợ.")
        signing_input = f"{header_seg}.{payload_seg}".encode("ascii")
        expected_sig = hmac.new(
            get_settings().auth_secret_key.encode("utf-8"),
            signing_input,
            hashlib.sha256,
        ).digest()
        actual_sig = _b64u_decode(sig_seg)
        if not hmac.compare_digest(actual_sig, expected_sig):
            raise InvalidTokenError("Chữ ký token không hợp lệ.")
        payload = json.loads(_b64u_decode(payload_seg))
    except (ValueError, TypeError, json.JSONDecodeError, UnicodeDecodeError) as exc:
        raise InvalidTokenError("Token không hợp lệ.") from exc

    if not isinstance(payload, dict):
        raise InvalidTokenError("Payload token không hợp lệ.")
    exp = payload.get("exp")
    if not isinstance(exp, int | float) or int(time.time()) >= exp:
        raise InvalidTokenError("Phiên đăng nhập đã hết hạn.")
    sub = payload.get("sub")
    if not isinstance(sub, str) or not sub.isascii() or not sub.isdecimal() or int(sub) < 1:
        raise InvalidTokenError("Token thiếu thông tin người dùng.")
    if payload.get("role") not in ("marketer", "admin"):
        raise InvalidTokenError("Token có vai trò không hợp lệ.")
    return payload


def parse_bearer_header(authorization: str | None) -> dict[str, Any] | None:
    """Trả payload nếu có Bearer token hợp lệ, None nếu không gửi Authorization header."""
    if authorization is None or not authorization.strip():
        return None
    parts = authorization.strip().split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1].strip():
        raise InvalidTokenError("Header Authorization phải có dạng 'Bearer <token>'.")
    return decode_access_token(parts[1].strip())


def register_user(*, full_name: str, email: str, password: str) -> UserRead:
    """Tạo tài khoản Marketer mới với quota mặc định 100.000 token."""
    pw_hash = hash_password(password)
    engine = get_postgres_engine(get_settings().database_url)
    query = text("""
        INSERT INTO public.users (email, full_name, password_hash, role, token_quota, tokens_consumed)
        VALUES (:email, :full_name, :password_hash, 'marketer', 100000, 0)
        RETURNING id, email, full_name, role, token_quota, tokens_consumed
    """)
    try:
        with engine.begin() as conn:
            row = (
                conn.execute(
                    query,
                    {"email": email, "full_name": full_name, "password_hash": pw_hash},
                )
                .mappings()
                .one()
            )
        return UserRead.model_validate(dict(row))
    except IntegrityError as exc:
        raise EmailAlreadyExistsError("Email này đã được đăng ký.") from exc


def authenticate_user(*, email: str, password: str) -> UserRead | None:
    """Xác thực email và mật khẩu; trả None nếu sai thông tin."""
    engine = get_postgres_engine(get_settings().database_url)
    query = text("""
        SELECT id, email, full_name, password_hash, role, token_quota, tokens_consumed
        FROM public.users
        WHERE lower(email) = :email
    """)
    with engine.connect() as conn:
        row = conn.execute(query, {"email": email}).mappings().one_or_none()
    if row is None or not verify_password(password, row["password_hash"]):
        return None
    return UserRead.model_validate(dict(row))


def get_user_by_id(user_id: int) -> UserRead | None:
    """Lấy thông tin người dùng theo ID."""
    engine = get_postgres_engine(get_settings().database_url)
    query = text("""
        SELECT id, email, full_name, role, token_quota, tokens_consumed
        FROM public.users
        WHERE id = :id
    """)
    with engine.connect() as conn:
        row = conn.execute(query, {"id": user_id}).mappings().one_or_none()
    return UserRead.model_validate(dict(row)) if row is not None else None
