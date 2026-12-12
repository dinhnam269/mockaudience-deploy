"""Truy cập Session trong một transaction, dùng chung cho các API của phòng chat."""

from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from decimal import Decimal

from sqlalchemy import text
from sqlalchemy.engine import Connection

from src.config import get_settings
from src.models.schemas import (
    SessionEstimateRequest,
    SessionHistoryItem,
    SessionRead,
    SessionStatus,
    SiblingSessionSummary,
    UserRole,
)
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
            WHERE s.id = :id AND (c.user_id = :owner OR :is_admin) FOR UPDATE OF s
        """),
            {"id": session_id, "owner": viewer.user_id, "is_admin": viewer.role == "admin"},
        )
        .mappings()
        .one_or_none()
    )
    if row is None:
        return None
    data = dict(row)
    batch_id = data.get("batch_id")
    if batch_id:
        sib_rows = (
            conn.execute(
                text("""
                    SELECT id, status, COALESCE(cardinality(persona_ids), 0) AS persona_count
                    FROM public.sessions
                    WHERE campaign_id = :cid AND batch_id = :bid
                    ORDER BY id ASC
                """),
                {"cid": data["campaign_id"], "bid": batch_id},
            )
            .mappings()
            .all()
        )
        data["sibling_sessions"] = [
            SiblingSessionSummary(
                session_id=int(s["id"]),
                group_index=idx,
                status=s["status"],
                persona_count=int(s["persona_count"] or 0),
            )
            for idx, s in enumerate(sib_rows, start=1)
        ]
    return SessionRead.model_validate(data)


def estimate_cost_usd(tokens: int) -> Decimal:
    """Tính chi phí tối đa (USD) theo đơn giá output gpt-4o-mini ($0.60 / 1M tokens)."""
    return round(tokens * Decimal("0.60") / 1_000_000, 4)


def estimate_session(conn: Connection, request: SessionEstimateRequest, viewer: Viewer) -> SessionRead | None:
    """Ước tính theo số Persona thực tế của Campaign thuộc người gửi (bỏ qua Campaign đã xóa mềm)."""
    count = conn.execute(
        text(
            "SELECT cardinality(persona_ids) FROM public.campaigns "
            "WHERE id = :id AND (user_id = :owner OR :is_admin) AND deleted_at IS NULL"
        ),
        {"id": request.campaign_id, "owner": viewer.user_id, "is_admin": viewer.role == "admin"},
    ).scalar_one_or_none()
    if count is None:
        return None
    tokens = int(count * request.rounds * 4000 * 1.3 + 2000)
    cost = estimate_cost_usd(tokens)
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


def confirm_budget(conn: Connection, session_id: int, max_tokens: int | None = None) -> SessionRead:
    """Ghi cờ xác nhận (và cập nhật trần token nếu có) trên phiên đã kiểm tra quyền và khóa."""
    if max_tokens is not None and max_tokens > 0:
        cost = estimate_cost_usd(max_tokens)
        row = (
            conn.execute(
                text("""
                UPDATE public.sessions
                SET budget_confirmed = true, estimated_tokens = :max_tokens, estimated_cost_usd = :cost
                WHERE id = :id RETURNING *
            """),
                {"id": session_id, "max_tokens": max_tokens, "cost": cost},
            )
            .mappings()
            .one()
        )
    else:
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


def list_sessions(
    conn: Connection,
    viewer: Viewer,
    *,
    status: SessionStatus | None = None,
    q: str | None = None,
    limit: int = 50,
    offset: int = 0,
) -> list[SessionHistoryItem]:
    """Liệt kê lịch sử các phiên thảo luận của user (mới nhất lên đầu), hỗ trợ lọc & tìm kiếm."""
    search_pattern = f"%{q.strip().lower()}%" if q and q.strip() else None
    rows = (
        conn.execute(
            text("""
                SELECT
                    s.id,
                    s.campaign_id,
                    c.product_name,
                    c.price,
                    s.status,
                    s.rounds,
                    cardinality(COALESCE(s.persona_ids, c.persona_ids)) AS persona_count,
                    r.purchase_intent_rate,
                    s.token_used,
                    s.estimated_tokens,
                    s.estimated_cost_usd,
                    s.batch_id,
                    (s.batch_id IS NOT NULL OR cardinality(c.persona_ids) >= 6) AS is_batch,
                    s.created_at
                FROM public.sessions s
                JOIN public.campaigns c ON c.id = s.campaign_id
                LEFT JOIN public.reports r ON r.session_id = s.id
                WHERE c.deleted_at IS NULL
                  AND (c.user_id = :owner OR :is_admin)
                  AND (CAST(:status AS TEXT) IS NULL OR s.status = :status)
                  AND (CAST(:q AS TEXT) IS NULL OR LOWER(c.product_name) LIKE :q)
                ORDER BY s.id DESC
                LIMIT :limit OFFSET :offset
            """),
            {
                "owner": viewer.user_id,
                "is_admin": viewer.role == "admin",
                "status": status,
                "q": search_pattern,
                "limit": limit,
                "offset": offset,
            },
        )
        .mappings()
        .all()
    )
    items: list[SessionHistoryItem] = []
    for row in rows:
        data = dict(row)
        data["total_cost_usd"] = float(estimate_cost_usd(int(data.get("token_used") or 0)))
        items.append(SessionHistoryItem.model_validate(data))
    return items
