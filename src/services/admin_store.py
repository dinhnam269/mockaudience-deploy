"""Truy vấn và thao tác quản trị (BE-08): duyệt Persona, giám sát hệ thống và cấp quota."""

from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.engine import Connection

from src.models.schemas import AdminMetricsRead, PersonaRead, UserRead
from src.services.session_store import estimate_cost_usd

_PERSONA_COLUMNS = (
    "id, source_uuid, name, sex, age, occupation, zone, region, background, "
    "income_level, pain_points, buying_triggers, speaking_style, system_prompt, status"
)


def list_pending_personas(conn: Connection) -> list[PersonaRead]:
    """Lấy danh sách Persona đang ở trạng thái nháp chờ Admin duyệt."""
    rows = conn.execute(
        text(f"SELECT {_PERSONA_COLUMNS} FROM public.personas WHERE status = 'draft' ORDER BY id DESC")
    ).mappings()
    return [PersonaRead.model_validate(dict(row)) for row in rows]


def approve_persona(conn: Connection, persona_id: int) -> PersonaRead | None:
    """Chuyển trạng thái Persona sang 'published' để xuất bản ra thư viện."""
    row = (
        conn.execute(
            text(
                f"UPDATE public.personas SET status = 'published' WHERE id = :id RETURNING {_PERSONA_COLUMNS}"
            ),
            {"id": persona_id},
        )
        .mappings()
        .one_or_none()
    )
    return PersonaRead.model_validate(dict(row)) if row is not None else None


def list_users(conn: Connection) -> list[UserRead]:
    """Lấy danh sách người dùng và mức sử dụng quota."""
    rows = conn.execute(
        text(
            "SELECT id, email, full_name, role, token_quota, tokens_consumed "
            "FROM public.users ORDER BY id ASC"
        )
    ).mappings()
    return [UserRead.model_validate(dict(row)) for row in rows]


def update_user_quota(conn: Connection, user_id: int, token_quota: int) -> UserRead | None:
    """Cập nhật hạn mức token_quota cho user theo ID."""
    row = (
        conn.execute(
            text(
                "UPDATE public.users SET token_quota = :quota WHERE id = :id "
                "RETURNING id, email, full_name, role, token_quota, tokens_consumed"
            ),
            {"id": user_id, "quota": token_quota},
        )
        .mappings()
        .one_or_none()
    )
    return UserRead.model_validate(dict(row)) if row is not None else None


def get_admin_metrics(conn: Connection) -> AdminMetricsRead:
    """Tổng hợp số liệu vận hành: user, campaign, session, token cost, guardrail và độ trễ lượt."""
    summary = (
        conn.execute(
            text("""
                SELECT
                    (SELECT COUNT(*) FROM public.users) AS total_users,
                    (SELECT COUNT(*) FROM public.campaigns WHERE deleted_at IS NULL) AS total_campaigns,
                    (SELECT COUNT(*) FROM public.sessions) AS total_sessions,
                    (SELECT COUNT(*) FROM public.sessions WHERE status = 'completed') AS completed_sessions,
                    (SELECT COUNT(*) FROM public.sessions WHERE status = 'failed') AS failed_sessions,
                    (SELECT COALESCE(SUM(token_used), 0) FROM public.sessions) AS total_tokens_used,
                    (SELECT COUNT(*) FROM public.personas WHERE status = 'draft') AS pending_personas
            """)
        )
        .mappings()
        .one()
    )

    msg_stats = (
        conn.execute(
            text("""
                SELECT
                    COUNT(*) AS total_messages,
                    COALESCE(SUM(retry_count), 0) AS total_retries,
                    COALESCE(SUM(CASE WHEN is_blocked THEN 1 ELSE 0 END), 0) AS blocked_messages
                FROM public.messages
            """)
        )
        .mappings()
        .one()
    )

    avg_latency = conn.execute(
        text("""
            WITH deltas AS (
                SELECT EXTRACT(
                    EPOCH FROM created_at - LAG(created_at) OVER (
                        PARTITION BY session_id ORDER BY created_at, id
                    )
                ) AS sec
                FROM public.messages
            )
            SELECT COALESCE(ROUND(AVG(sec)::numeric, 2), 0)
            FROM deltas
            WHERE sec > 0 AND sec <= 120
        """)
    ).scalar_one()

    total_messages = int(msg_stats["total_messages"] or 0)
    blocked_messages = int(msg_stats["blocked_messages"] or 0)
    total_tokens = int(summary["total_tokens_used"] or 0)
    guardrail_pass_rate = (
        round((total_messages - blocked_messages) / total_messages * 100, 1)
        if total_messages > 0
        else 100.0
    )

    return AdminMetricsRead(
        total_users=int(summary["total_users"] or 0),
        total_campaigns=int(summary["total_campaigns"] or 0),
        total_sessions=int(summary["total_sessions"] or 0),
        completed_sessions=int(summary["completed_sessions"] or 0),
        failed_sessions=int(summary["failed_sessions"] or 0),
        total_messages=total_messages,
        total_tokens_used=total_tokens,
        estimated_total_cost_usd=float(estimate_cost_usd(total_tokens)),
        total_retries=int(msg_stats["total_retries"] or 0),
        blocked_messages=blocked_messages,
        guardrail_pass_rate=guardrail_pass_rate,
        pending_personas=int(summary["pending_personas"] or 0),
        avg_turn_latency_sec=float(avg_latency or 0.0),
    )
