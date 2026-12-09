"""API routes v2 — truyền thread_id cho checkpointer để HITL resume hoạt động.

Vì sao đổi: graph v2 compile với MemorySaver — invoke bắt buộc có
`config={"configurable": {"thread_id": ...}}`. Client giữ session_id,
gửi lại kèm Command(resume=...) khi user duyệt/từ chối hành động rủi ro.
"""

import io
import json
import logging
from pathlib import Path
from typing import Annotated, Literal

from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile
from fastapi import Path as ApiPath
from fastapi.responses import JSONResponse
from langchain_core.exceptions import LangChainException
from langgraph.types import Command
from openai import OpenAIError
from pydantic import BaseModel, Field, StringConstraints, ValidationError, WithJsonSchema
from pypdf import PdfReader
from pypdf.errors import PdfReadError
from sqlalchemy.exc import ArgumentError, OperationalError

from src.agents.focus_group_guardrails import _QUALITY_REJECTION_MSG, check_input_safety
from src.agents.graph import agent
from src.api import session_budget
from src.config import get_settings
from src.models.schemas import (
    CampaignRead,
    ChatRequest,
    ChatResponse,
    CompetitorInfo,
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
_MAX_CAMPAIGN_DOCUMENT_BYTES = 5 * 1024 * 1024
_CAMPAIGN_IMAGE_SIGNATURES = {
    ".jpg": b"\xff\xd8\xff",
    ".jpeg": b"\xff\xd8\xff",
    ".png": b"\x89PNG\r\n\x1a\n",
}
_CAMPAIGN_DOCUMENT_EXTENSIONS = {".pdf", ".txt"}
_INPUT_SAFETY_400 = {"model": InputSafetyError, "description": "Nội dung bị Guardrails từ chối"}

CampaignPersonaId = Annotated[int, Field(ge=1, le=2_147_483_647)]
CampaignText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, pattern=r"^[^\x00]+$")]
# Swagger UI cần format binary trên từng item để hiển thị nút chọn file.
CampaignUpload = Annotated[
    UploadFile,
    WithJsonSchema({"type": "string", "format": "binary", "contentMediaType": "application/octet-stream"}),
]


def _input_safety_response(
    field: Literal["description", "message", "document", "competitor_info"],
    detail: str = "Phát hiện nội dung chứa Prompt Injection",
) -> JSONResponse:
    # FE đọc field ở cấp gốc để đánh dấu đúng ô nhập.
    body = InputSafetyError(detail=detail, field=field)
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


def _read_campaign_document(document: UploadFile | None) -> str | None:
    """Đọc và trích xuất văn bản từ file .pdf hoặc .txt (tối đa 5 MiB)."""
    if document is None or not (document.filename or "").strip():
        return None

    extension = Path(document.filename or "").suffix.lower()
    if extension not in _CAMPAIGN_DOCUMENT_EXTENSIONS:
        raise _invalid_campaign_field("document", "Tài liệu chỉ hỗ trợ định dạng .pdf hoặc .txt.")

    content = document.file.read(_MAX_CAMPAIGN_DOCUMENT_BYTES + 1)
    if len(content) > _MAX_CAMPAIGN_DOCUMENT_BYTES:
        raise _invalid_campaign_field("document", "Tài liệu sản phẩm tối đa 5 MB.")
    if not content:
        return None

    if extension == ".txt":
        extracted = content.decode("utf-8-sig", errors="replace").replace("\x00", "").strip()
        return extracted or None

    try:
        reader = PdfReader(io.BytesIO(content))
        pages_text = [(page.extract_text() or "").strip() for page in reader.pages]
    except (PdfReadError, Exception) as exc:
        raise _invalid_campaign_field("document", "Không thể đọc nội dung file PDF.") from exc

    extracted = "\n\n".join(part for part in pages_text if part).replace("\x00", "").strip()
    return extracted or None


def _parse_competitor_info(raw: str | None) -> tuple[CompetitorInfo | str | None, str | None]:
    """Chuẩn hóa competitor_info từ multipart form (hỗ trợ cả JSON object lẫn chuỗi văn bản thuần).

    Trả về cặp (giá_trị_lưu_DB, văn_bản_gộp_để_quét_Guardrails).
    """
    cleaned = (raw or "").strip()
    if not cleaned:
        return None, None

    # Nếu client gửi JSON object (VD: '{"name": "Lock&Lock", "price": "350.000đ"}'), validate theo CompetitorInfo.
    if cleaned.startswith("{"):
        try:
            parsed_json = json.loads(cleaned)
        except json.JSONDecodeError as exc:
            raise _invalid_campaign_field("competitor_info", "competitor_info dạng JSON không hợp lệ.") from exc
        if not isinstance(parsed_json, dict):
            raise _invalid_campaign_field("competitor_info", "competitor_info phải là object JSON hoặc chuỗi mô tả.")
        try:
            model = CompetitorInfo.model_validate(parsed_json)
        except ValidationError as exc:
            raise _invalid_campaign_field("competitor_info", "Thông tin đối thủ thiếu tên (name) hợp lệ.") from exc
        safety_text = " ".join(
            part.strip() for part in (model.name, model.price or "", model.highlights or "") if part and part.strip()
        )
        return model, safety_text

    return cleaned, cleaned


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


@router.post("/chat", summary="Trò chuyện với AI Agent (hỗ trợ HITL)", response_model=ChatResponse)
async def chat(request: ChatRequest) -> ChatResponse:
    """Gửi tin nhắn tới AI Agent. Nếu agent dừng chờ phê duyệt hành động rủi ro, dùng session_id trả về để gọi /chat/resume."""
    try:
        result = await agent.ainvoke({"query": request.message}, config=_config(request.session_id))
        return _to_chat_response(result, request.session_id)
    except Exception as exc:
        logger.error("FAILED /chat — %s", exc)
        raise HTTPException(status_code=500, detail=str(exc)) from exc


class ResumeRequest(BaseModel):
    session_id: str = Field(..., description="Mã thread/session trả về từ API /chat đang dừng chờ phê duyệt.")
    resume: str = Field(..., description="Quyết định của người dùng cho hành động rủi ro: 'approve' hoặc 'reject'.")


@router.post("/chat/resume", summary="Tiếp tục phiên chat sau bước phê duyệt HITL", response_model=ChatResponse)
async def chat_resume(request: ResumeRequest) -> ChatResponse:
    """Gửi quyết định phê duyệt ('approve') hoặc từ chối ('reject') để agent chạy tiếp từ điểm tạm dừng."""
    try:
        result = await agent.ainvoke(Command(resume=request.resume), config=_config(request.session_id))
        return _to_chat_response(result, request.session_id)
    except Exception as exc:
        logger.error("FAILED /chat/resume — %s", exc)
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.get("/status", summary="Kiểm tra trạng thái sẵn sàng của LangGraph Agent")
async def agent_status():
    """Trả thông tin trạng thái hoạt động và phiên bản của AI Agent."""
    return {"status": "ready", "agent": "LangGraph Agent v2.0"}


@router.post(
    "/personas/generate",
    tags=["Personas"],
    summary="Dùng AI sinh hồ sơ Persona nháp từ mô tả ngắn",
    response_model=PersonaCreate,
    responses={400: _INPUT_SAFETY_400},
)
def generate_persona_draft(request: PersonaGenerateRequest) -> PersonaCreate | JSONResponse:
    """Gọi Meta-Agent sinh bản nháp Persona từ mô tả ngắn (chưa lưu DB, để người dùng chỉnh sửa trước khi lưu)."""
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
        if isinstance(exc, ValueError) and str(exc) in (
            "Phát hiện Prompt Injection ở trường description",
            _QUALITY_REJECTION_MSG,
        ):
            detail = (
                "Phát hiện nội dung chứa Prompt Injection"
                if str(exc) == "Phát hiện Prompt Injection ở trường description"
                else str(exc)
            )
            return _input_safety_response("description", detail=detail)
        logger.warning("Generate Persona failed (%s)", type(exc).__name__)
        raise HTTPException(status_code=502, detail="Chưa tạo được Persona. Vui lòng thử lại.") from exc


@router.post(
    "/personas",
    tags=["Personas"],
    summary="Lưu Persona mới vào thư viện (trạng thái nháp)",
    response_model=PersonaRead,
    status_code=201,
)
def create_persona(request: PersonaCreate) -> PersonaRead:
    """Lưu hồ sơ Persona đã kiểm tra/chỉnh sửa vào PostgreSQL dưới dạng bản nháp ('draft')."""
    try:
        return persona_store.save_draft(request)
    except (ArgumentError, OperationalError) as exc:
        raise HTTPException(status_code=503, detail="PostgreSQL tạm thời không khả dụng.") from exc


@router.get(
    "/personas",
    tags=["Personas"],
    summary="Lấy danh sách toàn bộ Persona trong thư viện",
    response_model=list[PersonaRead],
)
def get_personas() -> list[PersonaRead]:
    """Trả về tất cả Persona mẫu hệ thống ('published') và bản nháp ('draft') để chọn khi tạo chiến dịch."""
    try:
        return persona_store.list_personas()
    except (ArgumentError, OperationalError) as exc:
        raise HTTPException(status_code=503, detail="PostgreSQL tạm thời không khả dụng.") from exc


@router.post(
    "/campaigns",
    tags=["Campaigns"],
    summary="Tạo chiến dịch sản phẩm mới",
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
    product_name: Annotated[
        CampaignText,
        Form(examples=["Bình giữ nhiệt 500 ml"], description="Tên sản phẩm cần thử nghiệm (bắt buộc, không để trống)."),
    ],
    price: Annotated[
        CampaignText,
        Form(examples=["189000 đ"], description="Mức giá sản phẩm hiển thị cho Persona đánh giá (bắt buộc)."),
    ],
    message: Annotated[
        CampaignText,
        Form(
            examples=["Giữ nóng và lạnh suốt ngày"],
            description="Thông điệp quảng cáo chính cần kiểm thử (bắt buộc, qua lọc Guardrails).",
        ),
    ],
    persona_ids: Annotated[
        list[CampaignPersonaId],
        Form(
            min_length=3,
            max_length=5,
            examples=[[1, 2, 3]],
            description="Danh sách 3–5 ID Persona không trùng nhau (lấy từ GET /api/v1/personas).",
        ),
    ],
    files: Annotated[
        list[CampaignUpload],
        File(min_length=1, max_length=3, description="Chọn 1–3 ảnh sản phẩm (.jpg, .jpeg hoặc .png), tối đa 5 MiB/ảnh."),
    ],
    description: Annotated[
        str | None,
        Form(
            pattern=r"^[^\x00]*$",
            examples=[""],
            description="Mô tả chi tiết tính năng/chất liệu sản phẩm (tùy chọn, qua lọc Guardrails).",
        ),
    ] = None,
    competitor_info: Annotated[
        str | None,
        Form(
            pattern=r"^[^\x00]*$",
            examples=[""],
            description="Thông tin đối thủ cạnh tranh tùy chọn (chuỗi mô tả hoặc JSON CompetitorInfo, qua lọc Guardrails).",
        ),
    ] = None,
    document: Annotated[
        CampaignUpload | None,
        File(description="Tài liệu brochure/thông số sản phẩm tùy chọn (.pdf hoặc .txt, tối đa 5 MiB, qua lọc Guardrails)."),
    ] = None,
) -> CampaignRead | JSONResponse:
    """Tạo chiến dịch mới gồm thông tin sản phẩm, 1–3 ảnh, tài liệu đính kèm & thông tin đối thủ (tùy chọn) để chạy Focus Group."""
    images = _read_campaign_images(files)
    document_text = _read_campaign_document(document)
    description = (description or "").strip() or None
    parsed_competitor, competitor_safety_text = _parse_competitor_info(competitor_info)

    safety_inputs: tuple[
        tuple[Literal["description", "message", "document", "competitor_info"], str | None], ...
    ] = (
        ("description", description),
        ("message", message),
        ("document", document_text),
        ("competitor_info", competitor_safety_text),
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
            document_text=document_text,
            competitor_info=parsed_competitor,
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


@router.get(
    "/campaigns",
    tags=["Campaigns"],
    summary="Liệt kê danh sách chiến dịch của người dùng",
    response_model=list[CampaignRead],
)
def list_campaigns(
    actor: session_budget.Actor,
    include_deleted: Annotated[
        bool,
        Query(description="Đặt true để kèm các chiến dịch đã xóa mềm trong vòng 7 ngày gần nhất (mặc định false)."),
    ] = False,
) -> list[CampaignRead]:
    """Lấy danh sách các chiến dịch thuộc người dùng hiện tại (Admin xem được toàn bộ)."""
    try:
        return campaign_store.list_campaigns(
            user_id=actor.user_id,
            user_role=actor.role,
            include_deleted=include_deleted,
        )
    except (ArgumentError, OperationalError) as exc:
        raise HTTPException(status_code=503, detail="PostgreSQL tạm thời không khả dụng.") from exc


@router.get(
    "/campaigns/{id}",
    tags=["Campaigns"],
    summary="Xem chi tiết một chiến dịch",
    response_model=CampaignRead,
)
def get_campaign(
    id: Annotated[
        int,
        ApiPath(ge=1, le=2_147_483_647, description="ID của chiến dịch cần xem chi tiết (số nguyên dương >= 1)."),
    ],
    actor: session_budget.Actor,
) -> CampaignRead:
    """Trả thông tin đầy đủ của một chiến dịch (gồm ảnh, document_text, competitor_info, persona_ids và deleted_at)."""
    try:
        campaign = campaign_store.get_campaign(campaign_id=id, user_id=actor.user_id, user_role=actor.role)
    except (ArgumentError, OperationalError) as exc:
        raise HTTPException(status_code=503, detail="PostgreSQL tạm thời không khả dụng.") from exc
    if campaign is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy Campaign.")
    return campaign


@router.delete(
    "/campaigns/{id}",
    tags=["Campaigns"],
    summary="Xóa mềm chiến dịch (lưu thùng rác 7 ngày)",
    response_model=CampaignRead,
)
def delete_campaign(
    id: Annotated[
        int,
        ApiPath(ge=1, le=2_147_483_647, description="ID của chiến dịch cần xóa mềm (số nguyên dương >= 1)."),
    ],
    actor: session_budget.Actor,
) -> CampaignRead:
    """Đánh dấu xóa mềm chiến dịch (gán deleted_at) và giữ lịch sử trong 7 ngày để cho phép khôi phục."""
    try:
        deleted = campaign_store.soft_delete_campaign(
            campaign_id=id,
            user_id=actor.user_id,
            user_role=actor.role,
        )
    except (ArgumentError, OperationalError) as exc:
        raise HTTPException(status_code=503, detail="PostgreSQL tạm thời không khả dụng.") from exc
    if deleted is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy Campaign.")
    return deleted


@router.post(
    "/campaigns/{id}/restore",
    tags=["Campaigns"],
    summary="Khôi phục chiến dịch đã xóa mềm",
    response_model=CampaignRead,
)
def restore_campaign(
    id: Annotated[
        int,
        ApiPath(
            ge=1,
            le=2_147_483_647,
            description="ID của chiến dịch đã xóa mềm trong vòng 7 ngày cần khôi phục (số nguyên dương >= 1).",
        ),
    ],
    actor: session_budget.Actor,
) -> CampaignRead:
    """Khôi phục một chiến dịch từ trạng thái xóa mềm nếu vẫn còn trong thời hạn 7 ngày."""
    try:
        restored = campaign_store.restore_campaign(
            campaign_id=id,
            user_id=actor.user_id,
            user_role=actor.role,
        )
    except campaign_store.CampaignRestoreExpiredError as exc:
        raise HTTPException(status_code=410, detail=str(exc)) from exc
    except (ArgumentError, OperationalError) as exc:
        raise HTTPException(status_code=503, detail="PostgreSQL tạm thời không khả dụng.") from exc
    if restored is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy Campaign.")
    return restored
