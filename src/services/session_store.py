"""Truy cập Session trong một transaction, dùng chung cho các API của phòng chat."""

from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from decimal import Decimal

from sqlalchemy import text
from sqlalchemy.engine import Connection

from src.config import get_settings
from src.models.schemas import SessionEstimateRequest, SessionRead, UserRole
from src.services.database import get_postgres_engine


@dataclass(frozen=True)
class Viewer:
    """Danh tính demo từ header, luôn đối chiếu với users trước khi truy cập."""

    user_id: int
    role: UserRole


@contextmanager
def transaction() -> Iterator[Connection]:
    """Mỗi thao tác dùng một transaction ngắn, commit trước khi trả dữ liệu."""
    with get_postgres_engine(get_settings().database_url).begin() as conn:
        yield conn


def user_role(conn: Connection, user_id: int) -> str | None:
    """Đọc vai trò thực của tài khoản demo."""
    return conn.execute(text("SELECT role FROM public.users WHERE id = :id"), {"id": user_id}).scalar_one_or_none()


def owned_session(conn: Connection, session_id: int, viewer: Viewer) -> SessionRead | None:
    """Khóa riêng dòng Session để start/stop và một lần polling thấy trạng thái nhất quán."""
    row = (
        conn.execute(
            text("""
            SELECT s.* FROM public.sessions s JOIN public.campaigns c ON c.id = s.campaign_id
            WHERE s.id = :id AND c.user_id = :owner FOR UPDATE OF s
        """),
            {"id": session_id, "owner": viewer.user_id},
        )
        .mappings()
        .one_or_none()
    )
    return SessionRead.model_validate(row) if row is not None else None


def estimate_session(conn: Connection, request: SessionEstimateRequest, viewer: Viewer) -> SessionRead | None:
    """Ước tính theo số Persona thực tế của Campaign thuộc người gửi."""
    count = conn.execute(
        text("SELECT cardinality(persona_ids) FROM public.campaigns WHERE id = :id AND user_id = :owner"),
        {"id": request.campaign_id, "owner": viewer.user_id},
    ).scalar_one_or_none()
    if count is None:
        return None
    # 1.300 = 1.000 token mỗi lượt + 30% retry. 1.500 token dành cho báo cáo.
    tokens = count * request.rounds * 1300 + 1500
    # Dự toán tối đa khi chưa biết tỷ lệ input/output: lấy giá output cao hơn
    # của gpt-4o-mini trong eval/cost_benchmark.py (USD / một triệu token).
    cost = round(tokens * Decimal("0.60") / 1_000_000, 4)
    row = (
        conn.execute(
            text("""
            INSERT INTO public.sessions (campaign_id, rounds, estimated_tokens, estimated_cost_usd)
            VALUES (:campaign_id, :rounds, :tokens, :cost) RETURNING *
        """),
            {**request.model_dump(), "tokens": tokens, "cost": cost},
        )
        .mappings()
        .one()
    )
    return SessionRead.model_validate(row)


def confirm_budget(conn: Connection, session_id: int) -> SessionRead:
    """Ghi cờ xác nhận trên phiên đã kiểm tra quyền và khóa."""
    row = (
        conn.execute(
            text("UPDATE public.sessions SET budget_confirmed = true WHERE id = :id RETURNING *"),
            {"id": session_id},
        )
        .mappings()
        .one()
    )
    return SessionRead.model_validate(row)


def set_running(conn: Connection, session_id: int) -> SessionRead:
    """Chuyển trạng thái trong cùng transaction kiểm tra budget và trạng thái cũ."""
    row = (
        conn.execute(
            text("UPDATE public.sessions SET status = 'running' WHERE id = :id RETURNING *"), {"id": session_id}
        )
        .mappings()
        .one()
    )
    return SessionRead.model_validate(row)
