"""Điều khiển phiên đang chạy."""

from fastapi import APIRouter, HTTPException
from sqlalchemy import text

from src.api.session_budget import CONFLICT, ERRORS, Actor, SessionId, api_transaction, require_session
from src.models.schemas import SessionRead

router = APIRouter(prefix="/sessions", tags=["Sessions"])


@router.post("/{id}/stop", response_model=SessionRead, responses={**ERRORS, 409: CONFLICT})
def stop(id: SessionId, actor: Actor) -> SessionRead:
    """Dừng phiên ngay tại DB; gửi lại lệnh dừng cùng phiên là an toàn."""
    with api_transaction(actor) as conn:
        session = require_session(conn, id, actor)
        if session.status == "stopped_user":
            return session
        if session.status != "running":
            raise HTTPException(409, "Chỉ dừng được phiên đang chạy.")
        row = (
            conn.execute(
                text("UPDATE public.sessions SET status = 'stopped_user' WHERE id = :id RETURNING *"), {"id": id}
            )
            .mappings()
            .one()
        )
        return SessionRead.model_validate(row)
