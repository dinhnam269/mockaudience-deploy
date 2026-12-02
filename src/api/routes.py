"""API routes v2 — truyền thread_id cho checkpointer để HITL resume hoạt động.

Vì sao đổi: graph v2 compile với MemorySaver — invoke bắt buộc có
`config={"configurable": {"thread_id": ...}}`. Client giữ session_id,
gửi lại kèm Command(resume=...) khi user duyệt/từ chối hành động rủi ro.
"""

import logging
from pathlib import Path
from typing import Annotated, Literal

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import JSONResponse
from langchain_core.exceptions import LangChainException
from langgraph.types import Command
from openai import OpenAIError
from pydantic import BaseModel, Field, StringConstraints, ValidationError, WithJsonSchema
from sqlalchemy.exc import ArgumentError, OperationalError

from src.agents.focus_group_guardrails import check_input_safety
from src.agents.graph import agent
from src.api import session_budget
from src.config import get_settings
from src.models.schemas import (
    CampaignRead,
    ChatRequest,
    ChatResponse,
    InputSafetyError,
    PersonaCreate,
    PersonaGenerateRequest,
    PersonaRead,
)
from src.services import campaign_store, persona_store

logger = logging.getLogger("ai20k.api")

router = APIRouter()
router.include_router(session_budget.router)


# Giới hạn thuộc hợp đồng upload, nên nằm cạnh phần xử lý multipart.
_MAX_CAMPAIGN_IMAGE_BYTES = 5 * 1024 * 1024
_CAMPAIGN_IMAGE_SIGNATURES = {
    ".jpg": b"\xff\xd8\xff",
    ".jpeg": b"\xff\xd8\xff",
    ".png": b"\x89PNG\r\n\x1a\n",
}
_INPUT_SAFETY_400 = {"model": InputSafetyError, "description": "Nội dung bị Guardrails từ chối"}

CampaignPersonaId = Annotated[int, Field(ge=1, le=2_147_483_647)]
CampaignText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, pattern=r"^[^\x00]+$")]
# Swagger UI cần format binary trên từng item để hiển thị nút chọn file.
CampaignUpload = Annotated[
    UploadFile,
    WithJsonSchema({"type": "string", "format": "binary", "contentMediaType": "application/octet-stream"}),
]


def _input_safety_response(field: Literal["description", "message"]) -> JSONResponse:
    # FE đọc field ở cấp gốc để đánh dấu đúng ô nhập.
    body = InputSafetyError(detail="Phát hiện nội dung chứa Prompt Injection", field=field)
    return JSONResponse(status_code=400, content=body.model_dump())


def _invalid_campaign_field(field: str, message: str) -> HTTPException:
    # Giữ cùng cấu trúc với lỗi FastAPI sinh cho trường multipart.
    return HTTPException(
        status_code=422,
        detail=[{"loc": ["body", field], "msg": message, "type": "value_error"}],
    )


def _read_campaign_images(files: list[UploadFile]) -> list[tuple[str, bytes]]:
    """Đọc tối đa 5 MiB mỗi ảnh và trả đuôi file đã xác thực cùng nội dung."""
    images = []
    for upload in files:
        extension = Path(upload.filename or "").suffix.lower()
        signature = _CAMPAIGN_IMAGE_SIGNATURES.get(extension)
        if signature is None:
            raise _invalid_campaign_field("files", "Ảnh phải có đuôi .jpg, .jpeg hoặc .png.")

        content = upload.file.read(_MAX_CAMPAIGN_IMAGE_BYTES + 1)
        if len(content) > _MAX_CAMPAIGN_IMAGE_BYTES:
            raise _invalid_campaign_field("files", "Mỗi ảnh được tối đa 5 MB.")
        if not content.startswith(signature):
            raise _invalid_campaign_field("files", "Nội dung ảnh không khớp với định dạng.")

        images.append((extension, content))
    return images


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
    responses={400: _INPUT_SAFETY_400},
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
            return _input_safety_response("description")
        if isinstance(exc, ValueError) and exc.args and str(exc.args[0]).startswith("Mô tả chưa đủ thông tin"):
            return JSONResponse(status_code=422, content={"detail": str(exc.args[0]), "field": "description"})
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


@router.post(
    "/campaigns",
    tags=["Campaigns"],
    response_model=CampaignRead,
    status_code=201,
    responses={400: _INPUT_SAFETY_400},
    # Swagger cần gửi mỗi ID thành một multipart field riêng để FastAPI đọc list[int].
    openapi_extra={
        "requestBody": {
            "content": {
                "multipart/form-data": {
                    "encoding": {"persona_ids": {"style": "form", "explode": True}},
                },
            },
        },
    },
)
def create_campaign(
    actor: session_budget.Actor,
    product_name: Annotated[CampaignText, Form(examples=["Bình giữ nhiệt 500 ml"])],
    price: Annotated[CampaignText, Form(examples=["189000 đ"])],
    message: Annotated[CampaignText, Form(examples=["Giữ nóng và lạnh suốt ngày"])],
    persona_ids: Annotated[
        list[CampaignPersonaId],
        Form(min_length=3, max_length=5, examples=[[1, 2, 3]], description="Lấy 3–5 ID từ GET /api/v1/personas."),
    ],
    files: Annotated[
        list[CampaignUpload],
        File(min_length=1, max_length=3, description="Chọn 1–3 ảnh JPG, JPEG hoặc PNG, mỗi ảnh tối đa 5 MiB."),
    ],
    description: Annotated[
        str | None, Form(pattern=r"^[^\x00]*$", examples=[""], description="Có thể để trống.")
    ] = None,
) -> CampaignRead | JSONResponse:
    """Tạo Campaign và trả ID cho bước ước tính ngân sách."""
    images = _read_campaign_images(files)
    description = (description or "").strip() or None
    safety_inputs: tuple[tuple[Literal["description", "message"], str | None], ...] = (
        ("description", description),
        ("message", message),
    )

    try:
        for field, value in safety_inputs:
            if value is None:
                continue
            is_safe, _ = check_input_safety(value, field)
            if not is_safe:
                return _input_safety_response(field)
    except (LangChainException, OpenAIError, ValueError) as exc:
        logger.warning("Campaign input check failed (%s)", type(exc).__name__)
        raise HTTPException(status_code=502, detail="Chưa kiểm tra được nội dung Campaign.") from exc

    try:
        return campaign_store.save_campaign(
            user_id=actor.user_id,
            user_role=actor.role,
            product_name=product_name,
            description=description,
            price=price,
            message=message,
            persona_ids=persona_ids,
            images=images,
        )
    except campaign_store.CampaignPersonasError as exc:
        raise _invalid_campaign_field("persona_ids", str(exc)) from exc
    except campaign_store.CampaignUserNotFoundError as exc:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng.") from exc
    except campaign_store.CampaignRoleMismatchError as exc:
        raise HTTPException(status_code=403, detail="Vai trò không khớp với người dùng.") from exc
    except (ArgumentError, OperationalError) as exc:
        raise HTTPException(status_code=503, detail="PostgreSQL tạm thời không khả dụng.") from exc
    except OSError as exc:
        logger.error("Campaign image storage failed (%s)", type(exc).__name__)
        raise HTTPException(status_code=500, detail="Chưa lưu được ảnh Campaign.") from exc
