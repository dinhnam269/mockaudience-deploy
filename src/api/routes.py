"""API routes v2 — truyền thread_id cho checkpointer để HITL resume hoạt động.

Vì sao đổi: graph v2 compile với MemorySaver — invoke bắt buộc có
`config={"configurable": {"thread_id": ...}}`. Client giữ session_id,
gửi lại kèm Command(resume=...) khi user duyệt/từ chối hành động rủi ro.
"""

import logging

from fastapi import APIRouter, HTTPException
from fastapi.responses import JSONResponse
from langchain_core.exceptions import LangChainException
from langgraph.types import Command
from openai import OpenAIError
from pydantic import BaseModel, ValidationError
from sqlalchemy.exc import ArgumentError, OperationalError

from src.agents.graph import agent
from src.config import get_settings
from src.models.schemas import ChatRequest, ChatResponse, PersonaCreate, PersonaGenerateRequest, PersonaRead
from src.services import persona_store

logger = logging.getLogger("ai20k.api")

router = APIRouter()


def _config(session_id: str) -> dict:
    return {"configurable": {"thread_id": session_id}}


def _to_chat_response(result: dict, session_id: str) -> ChatResponse:
    # Cả /chat lẫn /chat/resume đều có thể dừng ở interrupt (vd agent muốn gửi email thứ 2)
    if "__interrupt__" in result:
        interrupts = result["__interrupt__"]
        payload = getattr(interrupts[0], "value", interrupts[0])
        return ChatResponse(
            response=f"[CẦN PHÊ DUYỆT] {payload}. POST /chat/resume với resume='approve' hoặc 'reject'.",
            analysis="HITL interrupt",
            session_id=session_id,
        )
    trace = result.get("tool_trace", [])
    analysis = "; ".join(f"{t['tool']}({t['args']}) -> {str(t['output'])[:60]}" for t in trace)
    return ChatResponse(response=result.get("response", ""), analysis=analysis, session_id=session_id)


@router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest) -> ChatResponse:
    """Chat với AI agent. Nếu agent đang chờ human review, response chứa hướng dẫn resume."""
    try:
        result = await agent.ainvoke({"query": request.message}, config=_config(request.session_id))
        return _to_chat_response(result, request.session_id)
    except Exception as exc:
        logger.error("FAILED /chat — %s", exc)
        raise HTTPException(status_code=500, detail=str(exc)) from exc


class ResumeRequest(BaseModel):
    session_id: str  # bắt buộc — lấy từ ChatResponse.session_id của /chat
    resume: str  # "approve" | "reject"


@router.post("/chat/resume", response_model=ChatResponse)
async def chat_resume(request: ResumeRequest) -> ChatResponse:
    """Resume sau HITL interrupt — phê duyệt hoặc từ chối hành động rủi ro."""
    try:
        result = await agent.ainvoke(Command(resume=request.resume), config=_config(request.session_id))
        return _to_chat_response(result, request.session_id)
    except Exception as exc:
        logger.error("FAILED /chat/resume — %s", exc)
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.get("/status")
async def agent_status():
    """Kiểm tra trạng thái agent."""
    return {"status": "ready", "agent": "LangGraph Agent v2.0"}


@router.post(
    "/personas/generate",
    tags=["Personas"],
    response_model=PersonaCreate,
    responses={400: {"description": "Mô tả bị Guardrails từ chối"}},
)
def generate_persona_draft(request: PersonaGenerateRequest) -> PersonaCreate | JSONResponse:
    """Dùng Meta-Agent của TV1 để sinh hồ sơ nháp cho người dùng chỉnh sửa."""
    try:
        # Áp giới hạn của schema chung lên nội dung đã bỏ khoảng trắng hai đầu.
        description = PersonaGenerateRequest(description=request.description.strip()).description
    except ValidationError as exc:
        raise HTTPException(status_code=422, detail="Mô tả Persona quá ngắn sau khi bỏ khoảng trắng.") from exc
    if not get_settings().openai_api_key.strip():
        raise HTTPException(status_code=503, detail="Meta-Agent chưa được cấu hình.")

    try:
        # Client OpenAI của TV1 được tạo khi import. Chỉ nạp khi cần sinh Persona.
        from src.agents.meta_agent import generate_persona

        return generate_persona(description)
    except (LangChainException, OpenAIError, ValueError) as exc:
        # Meta-Agent báo từ chối bằng ValueError(reason). Đối chiếu đúng thông điệp
        # của Guardrails hiện có để phân biệt với ValueError khi provider trả sai schema.
        if isinstance(exc, ValueError) and exc.args == ("Phát hiện Prompt Injection ở trường description",):
            return JSONResponse(
                status_code=400,
                content={"detail": "Phát hiện nội dung chứa Prompt Injection", "field": "description"},
            )
        logger.warning("Generate Persona failed (%s)", type(exc).__name__)
        raise HTTPException(status_code=502, detail="Chưa tạo được Persona. Vui lòng thử lại.") from exc


@router.post("/personas", tags=["Personas"], response_model=PersonaRead, status_code=201)
def create_persona(request: PersonaCreate) -> PersonaRead:
    """Lưu Persona đã chỉnh sửa dưới dạng bản nháp."""
    try:
        return persona_store.save_draft(request)
    except (ArgumentError, OperationalError) as exc:
        raise HTTPException(status_code=503, detail="PostgreSQL tạm thời không khả dụng.") from exc


@router.get("/personas", tags=["Personas"], response_model=list[PersonaRead])
def get_personas() -> list[PersonaRead]:
    """Đọc danh sách Persona mẫu và nháp cho giao diện demo G2."""
    try:
        return persona_store.list_personas()
    except (ArgumentError, OperationalError) as exc:
        raise HTTPException(status_code=503, detail="PostgreSQL tạm thời không khả dụng.") from exc
