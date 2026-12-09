"""Điều khiển phiên đang chạy: dừng phiên, chen câu hỏi (US-07) và tiếp tục phiên gián đoạn."""

from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Body, HTTPException, Request
from fastapi.responses import JSONResponse
from sqlalchemy import text

from src.agents.focus_group_guardrails import check_input_safety
from src.api.session_budget import CONFLICT, ERRORS, Actor, SessionId, api_transaction, require_session
from src.config import get_settings
from src.models.schemas import InputSafetyError, InterjectRequest, ResumeSessionRequest, SessionRead
from src.services import session_store

router = APIRouter(prefix="/sessions", tags=["Sessions"])


@router.post(
    "/{id}/stop",
    summary="Dừng khẩn cấp phiên đang chạy",
    response_model=SessionRead,
    responses={**ERRORS, 409: CONFLICT},
)
def stop(id: SessionId, actor: Actor) -> SessionRead:
    """Chuyển phiên đang chạy sang trạng thái 'stopped_user' và giữ nguyên các tin nhắn đã lưu."""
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


@router.post(
    "/{id}/interject",
    summary="Gửi câu hỏi chen ngang cho vòng thảo luận kế tiếp",
    response_model=SessionRead,
    responses={**ERRORS, 400: {"model": InputSafetyError}, 409: CONFLICT},
)
def interject(id: SessionId, payload: InterjectRequest, actor: Actor) -> SessionRead | JSONResponse:
    """Lưu câu hỏi điều phối viên (US-07, đã qua lọc Guardrails) để các Persona trả lời trực tiếp ở vòng kế tiếp."""
    is_safe, _ = check_input_safety(payload.question, "message")
    if not is_safe:
        return JSONResponse(
            status_code=400,
            content=InputSafetyError(
                detail="Phát hiện nội dung chứa Prompt Injection",
                field="message",
            ).model_dump(),
        )

    with api_transaction(actor) as conn:
        session = require_session(conn, id, actor)
        if session.status not in ("created", "running"):
            raise HTTPException(409, "Chỉ chen câu hỏi khi phiên chưa kết thúc.")
        row = (
            conn.execute(
                text("UPDATE public.sessions SET pending_interject = :q WHERE id = :id RETURNING *"),
                {"id": id, "q": payload.question},
            )
            .mappings()
            .one()
        )
        return SessionRead.model_validate(row)


@router.post(
    "/{id}/resume",
    summary="Tiếp tục chạy phiên bị dừng hoặc gặp lỗi",
    response_model=SessionRead,
    status_code=202,
    responses={**ERRORS, 409: CONFLICT},
)
def resume(
    id: SessionId,
    actor: Actor,
    request: Request,
    tasks: BackgroundTasks,
    body: Annotated[
        ResumeSessionRequest | None,
        Body(description="Tùy chọn tăng ngân sách max_tokens khi tiếp tục phiên bị dừng do chạm trần token."),
    ] = None,
) -> SessionRead:
    """Chạy tiếp phiên ở trạng thái 'failed', 'stopped_user' hoặc 'stopped_budget' mà không làm mất các tin nhắn cũ."""
    with api_transaction(actor) as conn:
        session = require_session(conn, id, actor)
        if session.status not in ("failed", "stopped_user", "stopped_budget"):
            raise HTTPException(409, "Chỉ tiếp tục được phiên đã dừng hoặc gặp sự cố.")

        worker = getattr(request.app.state, "run_session", None)
        if worker is None:
            raise HTTPException(503, "Worker phiên chưa sẵn sàng.")
        if not get_settings().openai_api_key.strip():
            raise HTTPException(503, "Chưa cấu hình model cho phiên.")

        effective_tokens = session.estimated_tokens
        if body is not None and body.max_tokens is not None:
            if body.max_tokens <= session.token_used:
                raise HTTPException(409, "Ngân sách mới phải lớn hơn số token đã dùng.")
            effective_tokens = body.max_tokens
            new_cost = session_store.estimate_cost_usd(effective_tokens)
            conn.execute(
                text("UPDATE public.sessions SET estimated_tokens = :tokens, estimated_cost_usd = :cost WHERE id = :id"),
                {"id": id, "tokens": effective_tokens, "cost": new_cost},
            )
        elif session.token_used >= session.estimated_tokens:
            raise HTTPException(409, "Phiên đã đạt trần token, hãy tăng ngân sách trước khi tiếp tục.")

        conn.execute(text("DELETE FROM public.reports WHERE session_id = :id"), {"id": id})
        session = session_store.set_running(conn, id)

    tasks.add_task(worker, id)
    return session
