"""Pydantic schemas — schema-first anti-hallucination (good practice #4, team 012).

Vì sao tồn tại: output LLM không validate = không biết lúc nào agent bịa.
Mọi output quan trọng (quyết định reasoning, câu trả lời cuối) PHẢI đi qua
một Pydantic schema ở đây; sai schema → exception tường minh, không có
silent fallback.
"""

import re
from datetime import datetime
from typing import Annotated, Literal
from uuid import uuid4

from pydantic import BaseModel, BeforeValidator, ConfigDict, Field, field_validator, model_validator


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=5000, description="Tin nhắn từ user")
    session_id: str = Field(
        default_factory=lambda: uuid4().hex,
        description="Thread ID cho checkpointer (HITL multi-turn). Bỏ trống → mỗi request một thread mới",
    )


class ChatResponse(BaseModel):
    response: str = Field(..., description="Phản hồi từ agent")
    analysis: str = Field(default="", description="Phân tích nội bộ (tool trace tóm tắt)")
    session_id: str = Field(default="", description="Thread ID để gửi lại khi resume / chat tiếp")


class AgentDecision(BaseModel):
    """Output của node `reason` — LLM PHẢI trả đúng schema này.

    model_validator enforce nhất quán nội tại (action=tool thì phải có
    tool_name) — bắt lỗi schema ở chỗ sinh ra, không đợi chạy sai ở runtime.
    """

    thought: str = Field(..., min_length=1, description="Suy luận ngắn của agent ở vòng này")
    action: Literal["tool", "final"]
    tool_name: str | None = Field(default=None, description="Bắt buộc nếu action='tool'")
    tool_args: dict = Field(default_factory=dict, description="Tham số cho tool")
    enough_data: bool = Field(
        default=False,
        description="Self-assessment: đã đủ dữ kiện để trả lời chưa?",
    )
    final_answer: str | None = Field(default=None, description="Bắt buộc nếu action='final'")

    @model_validator(mode="after")
    def _check_consistency(self) -> "AgentDecision":
        if self.action == "tool" and not self.tool_name:
            raise ValueError("action='tool' đòi hỏi tool_name không rỗng")
        if self.action == "final":
            if self.tool_name:
                raise ValueError("action='final' không được kèm tool_name")
            if not self.final_answer or not self.final_answer.strip():
                raise ValueError("action='final' đòi hỏi final_answer không rỗng")
        return self


class FinalAnswer(BaseModel):
    """Output của node `finalize` / `finalize_with_partial`."""

    answer: str = Field(..., min_length=1)
    confidence: float = Field(..., ge=0.0, le=1.0)
    used_tools: list[str] = Field(default_factory=list)


class AgentAnswer(BaseModel):
    """Output có cấu trúc của agent (pattern retrieve→synthesize→validate — src/agents/nodes/).

    - `verdict` là Literal → LLM không thể bịa giá trị ngoài tập cho phép.
    - `confidence` bị kẹp trong [0, 1] → không có confidence 1.5 hay -0.3.
    - `citation_ids` ràng buộc: nếu verdict khác "uncertain" thì PHẢI có citation
      (check ở nodes/validate_node.py).
    """

    verdict: Literal["supported", "partially_supported", "unsupported", "uncertain"] = Field(
        description="Mức độ chắc chắn của câu trả lời so với ngữ cảnh"
    )
    confidence: float = Field(ge=0.0, le=1.0, description="Độ tin cậy, kẹp trong [0, 1]")
    answer: str = Field(min_length=1, max_length=2000, description="Câu trả lời cho user")
    citation_ids: list[str] = Field(default_factory=list, description="ID các chunk đã dùng, dạng ['chunk_1', ...]")

    # Quy tắc conservative: khoanh vùng "uncertain" thay vì bịa "supported" (inspire team 012).
    def is_safe(self) -> bool:
        if self.verdict != "uncertain" and not self.citation_ids:
            return False
        if self.verdict == "supported" and self.confidence < 0.6:
            return False
        return True


# ---------------------------------------------------------------------------
# MockAudience Schemas
# ---------------------------------------------------------------------------

UserRole = Literal["marketer", "admin"]
SexType = Literal["Nam", "Nữ"]
ZoneType = Literal["Đô Thị", "Nông Thôn"]
PersonaStatus = Literal["draft", "published"]
SessionStatus = Literal["created", "running", "stopped_budget", "stopped_user", "completed", "failed"]
DecisionType = Literal["buy", "consider", "not_buy"]
SentimentType = Literal["positive", "neutral", "negative"]
EmotionType = Literal["positive", "neutral", "negative"]


# --- User ---


_EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class UserBase(BaseModel):
    """Shared user attributes."""

    email: str
    full_name: str = ""
    role: UserRole
    token_quota: int
    tokens_consumed: int


class UserRead(UserBase):
    """User schema returned by API responses."""

    model_config = ConfigDict(from_attributes=True)

    id: int | str


class RegisterRequest(BaseModel):
    """Payload đăng ký tài khoản Marketer mới."""

    full_name: str = Field(..., min_length=2, max_length=100, description="Họ và tên người dùng (từ 2 đến 100 ký tự).")
    email: str = Field(..., min_length=5, max_length=254, description="Địa chỉ email đăng ký hợp lệ và chưa tồn tại.")
    password: str = Field(..., min_length=6, max_length=128, description="Mật khẩu đăng nhập (từ 6 đến 128 ký tự).")

    @field_validator("full_name")
    @classmethod
    def _clean_full_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Họ và tên phải có ít nhất 2 ký tự.")
        return cleaned

    @field_validator("email")
    @classmethod
    def _clean_email(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if not _EMAIL_PATTERN.match(cleaned):
            raise ValueError("Email không đúng định dạng.")
        return cleaned


class LoginRequest(BaseModel):
    """Payload đăng nhập bằng email và mật khẩu."""

    email: str = Field(
        ...,
        min_length=3,
        max_length=254,
        description="Email tài khoản đã đăng ký (VD demo: marketer@example.test hoặc admin@example.test).",
    )
    password: str = Field(..., min_length=1, max_length=128, description="Mật khẩu tài khoản (VD demo: demo1234).")

    @field_validator("email")
    @classmethod
    def _clean_email(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if not _EMAIL_PATTERN.match(cleaned):
            raise ValueError("Email không đúng định dạng.")
        return cleaned


class AuthResponse(BaseModel):
    """Phản hồi chuẩn sau khi đăng ký hoặc đăng nhập thành công."""

    access_token: str
    token_type: Literal["bearer"] = "bearer"
    user: UserRead


class InputSafetyError(BaseModel):
    """Body chung cho lỗi Guardrails ở form Persona và Campaign."""

    # Cho phép báo lỗi chính xác ở trường competitor_info nếu chứa Prompt Injection.
    detail: str
    field: Literal["description", "message", "document", "competitor_info"]


# --- Persona ---


class PersonaGenerateRequest(BaseModel):
    """Request payload for AI persona generation."""

    description: str = Field(
        ...,
        min_length=5,
        description="Mô tả ngắn về khách hàng mục tiêu để AI sinh hồ sơ Persona (tối thiểu 5 ký tự, qua lọc Guardrails).",
    )


class PersonaBase(BaseModel):
    """Core persona attributes compatible with nvidia/Nemotron-Personas-Vietnam."""

    source_uuid: str | None = Field(
        default=None, description="UUID gốc nếu nhập từ dataset Nemotron (tùy chọn, để trống với Persona tự tạo)."
    )
    name: str = Field(..., description="Họ tên hoặc bí danh của khách hàng ảo.")
    sex: SexType = Field(..., description="Giới tính: 'Nam' hoặc 'Nữ'.")
    age: int = Field(..., ge=10, le=100, description="Độ tuổi của Persona (từ 10 đến 100).")
    occupation: str = Field(..., description="Nghề nghiệp hiện tại.")
    zone: ZoneType = Field(..., description="Khu vực sinh sống: 'Đô Thị' hoặc 'Nông Thôn'.")
    region: str = Field(..., description="Vùng miền (VD: 'Miền Bắc', 'Miền Trung', 'Miền Nam').")
    background: str = Field(..., description="Bối cảnh sống, thói quen tiêu dùng và gia đình.")
    income_level: str = Field(..., description="Mức thu nhập / khả năng chi tiêu.")
    pain_points: list[str] = Field(
        ..., min_length=2, description="Danh sách ít nhất 2 điểm đau hoặc rào cản mua hàng."
    )
    buying_triggers: list[str] = Field(..., description="Các yếu tố kích thích quyết định mua hàng.")
    speaking_style: str = Field(..., description="Phong cách nói chuyện đặc trưng khi thảo luận.")
    system_prompt: str = Field(..., description="Chỉ dẫn nhập vai (System Prompt) dùng cho agent Persona.")
    industry_tags: list[str] = Field(
        default_factory=list,
        description="Danh sách nhóm ngành phù hợp (VD: 'F&B', 'Mỹ phẩm', 'Công nghệ', 'Mẹ & Bé', 'Tiêu dùng').",
    )
    source: str | None = Field(
        default=None,
        description="Nguồn gốc hồ sơ (VD: 'nvidia/Nemotron-Personas-Vietnam' hoặc None nếu tự tạo).",
    )


class PersonaCreate(PersonaBase):
    """Payload for creating or saving a persona."""

    status: PersonaStatus = Field(
        default="draft", description="Trạng thái xuất bản: 'draft' (nháp chờ duyệt) hoặc 'published' (công khai)."
    )


class PersonaRead(PersonaCreate):
    """Persona schema returned by API responses."""

    model_config = ConfigDict(from_attributes=True)

    id: int | str


# --- Campaign ---


class CompetitorInfo(BaseModel):
    """Thông tin đối thủ cạnh tranh để Persona so sánh trực tiếp."""

    name: str = Field(..., min_length=1, description="Tên sản phẩm hoặc thương hiệu đối thủ cạnh tranh (bắt buộc).")
    price: str | None = Field(default=None, description="Mức giá tham khảo của đối thủ (tùy chọn, VD: '350.000đ').")
    highlights: str | None = Field(default=None, description="Điểm mạnh / đặc trưng nổi bật của đối thủ (tùy chọn).")


class CampaignCreate(BaseModel):
    """Payload for creating a focus-group campaign."""

    product_name: str
    description: str | None = None
    image_urls: list[str] = Field(..., min_length=1, max_length=3)
    price: str
    message: str
    document_text: str | None = None
    competitor_info: CompetitorInfo | str | None = None
    persona_ids: list[int | str] = Field(..., min_length=3, max_length=5)


class CampaignRead(CampaignCreate):
    """Campaign schema returned by API responses."""

    model_config = ConfigDict(from_attributes=True)

    id: int | str
    user_id: int | str
    # Chiến dịch đã kích hoạt run-batch có thể chứa từ 6 đến 15 Persona để FE mở tab Đa nhóm.
    persona_ids: list[int | str] = Field(..., min_length=3, max_length=15)
    deleted_at: datetime | None = None


# --- Session ---


def _integer_value(value: object) -> object:
    """Chấp nhận ID/số vòng dạng số nguyên hoặc chuỗi chữ số của giao diện."""
    if type(value) is int or (isinstance(value, str) and value.isascii() and value.isdecimal()):
        return value
    raise ValueError("Cần một số nguyên.")


SessionInteger = Annotated[int, BeforeValidator(_integer_value)]


class SessionEstimateRequest(BaseModel):
    """Request payload for estimating focus-group session cost."""

    campaign_id: SessionInteger = Field(
        ge=1, le=2_147_483_647, description="ID của chiến dịch cần ước tính ngân sách (số nguyên dương >= 1)."
    )
    rounds: SessionInteger = Field(
        default=3, ge=1, le=5, description="Số vòng thảo luận muốn chạy (từ 1 đến 5, mặc định 3 vòng)."
    )


class SiblingSessionSummary(BaseModel):
    """Thông tin tóm tắt một nhóm con anh em trong cùng đợt chạy đa nhóm (run-batch)."""

    session_id: int | str
    group_index: int
    status: SessionStatus
    persona_count: int = 0


class SessionRead(BaseModel):
    """Session schema returned by API responses."""

    model_config = ConfigDict(from_attributes=True)

    id: int | str
    campaign_id: int | str
    rounds: int
    estimated_tokens: int
    estimated_cost_usd: float
    budget_confirmed: bool = False
    token_used: int = 0
    status: SessionStatus = "created"
    pending_interject: str | None = None
    # Nhóm Persona riêng (3–5 người) và mã đợt chạy song song nếu thuộc Multi-Session Batch.
    persona_ids: list[int | str] | None = None
    batch_id: str | None = None
    created_at: datetime | None = None
    sibling_sessions: list[SiblingSessionSummary] = Field(default_factory=list)


class SessionHistoryItem(BaseModel):
    """Thông tin tóm tắt 1 phiên thảo luận trong màn hình Lịch sử phiên (/sessions)."""

    id: int | str
    campaign_id: int | str
    product_name: str
    price: str
    status: SessionStatus = "created"
    rounds: int = 3
    persona_count: int = 3
    purchase_intent_rate: float | None = None
    token_used: int = 0
    estimated_tokens: int = 0
    estimated_cost_usd: float = 0.0
    total_cost_usd: float = 0.0
    is_batch: bool = False
    batch_id: str | None = None
    created_at: datetime | None = None


class InterjectRequest(BaseModel):
    """Câu hỏi điều phối viên chen vào giữa phiên thảo luận (US-07)."""

    question: str = Field(
        ...,
        min_length=3,
        max_length=500,
        description="Nội dung câu hỏi điều phối viên chen vào vòng kế tiếp (3–500 ký tự, qua lọc Guardrails).",
    )

    @field_validator("question")
    @classmethod
    def _clean_question(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise ValueError("Câu hỏi chen ngang phải có ít nhất 3 ký tự.")
        return cleaned


class ResumeSessionRequest(BaseModel):
    """Tùy chọn tăng ngân sách khi tiếp tục một phiên bị gián đoạn."""

    max_tokens: int | None = Field(
        default=None,
        ge=1,
        description="Trần token tối đa mới (phải lớn hơn số token đã dùng nếu phiên dừng do hết ngân sách; có thể bỏ trống).",
    )


class UserQuotaUpdate(BaseModel):
    """Payload Admin cập nhật hạn mức token_quota cho user."""

    token_quota: int = Field(
        ...,
        ge=0,
        le=100_000_000,
        description="Hạn mức token mới cấp cho người dùng (số nguyên từ 0 đến 100.000.000).",
    )


class AdminMetricsRead(BaseModel):
    """Số liệu giám sát hệ thống cho Admin Dashboard."""

    total_users: int
    total_campaigns: int
    total_sessions: int
    completed_sessions: int
    failed_sessions: int
    total_messages: int
    total_tokens_used: int
    estimated_total_cost_usd: float
    total_retries: int
    blocked_messages: int
    guardrail_pass_rate: float
    pending_personas: int
    avg_turn_latency_sec: float


# --- Message ---


class MessageRead(BaseModel):
    """Message schema returned by API responses."""

    model_config = ConfigDict(from_attributes=True)

    id: int | str
    session_id: int | str
    persona_id: int | str
    persona_name: str
    round_number: int
    content: str
    decision: DecisionType | None = None
    emotion: EmotionType = "neutral"
    retry_count: int = 0
    is_blocked: bool = False
    created_at: datetime


class SessionMessagesRead(BaseModel):
    """Ảnh chụp trạng thái Session và transcript cho mỗi lần polling."""

    status: SessionStatus
    token_used: int
    estimated_tokens: int
    messages: list[MessageRead]


class AgentTurnOutput(BaseModel):
    """Structured output for persona_agent in the final round."""

    content: str
    decision: DecisionType
    emotion: EmotionType = "neutral"


# --- Report ---


class ReportPoint(BaseModel):
    """Single pro/con insight with supporting message citations."""

    point: str
    citations: list[int | str]


class DecisionBreakdown(BaseModel):
    """Count of persona decisions across the session."""

    buy: int
    consider: int
    not_buy: int


class RecommendedFix(BaseModel):
    """Actionable product, pricing, or messaging fix suggested from focus-group feedback."""

    title: str
    new_price: str | None = None
    new_message: str | None = None
    reason: str


class ReportExtracted(BaseModel):
    """Structured output for insight_extractor."""

    overall_sentiment: SentimentType
    pros: list[ReportPoint]
    cons: list[ReportPoint]
    recommended_fixes: list[RecommendedFix] = Field(default_factory=list)


class ReportRead(ReportExtracted):
    """Report schema returned by API responses."""

    model_config = ConfigDict(from_attributes=True)

    id: int | str
    session_id: int | str
    purchase_intent_rate: float = Field(..., ge=0.0, le=100.0)
    decision_breakdown: DecisionBreakdown


# --- Multi-Session Batch (BE-10) & A/B Session Comparison (BE-11) ---


class BatchRunRequest(BaseModel):
    """Payload kích hoạt chạy đa nhóm song song (6–15 Persona chia thành 2–3 nhóm 3–5 người)."""

    persona_ids: list[SessionInteger] | None = Field(
        default=None,
        min_length=6,
        max_length=15,
        description="Danh sách 6–15 Persona ID không trùng lặp. Có thể bỏ trống nếu Campaign đã có sẵn 6–15 Persona.",
    )
    rounds: SessionInteger = Field(
        default=3, ge=1, le=5, description="Số vòng thảo luận cho mỗi nhóm con (từ 1 đến 5, mặc định 3 vòng)."
    )
    max_tokens_per_session: SessionInteger | None = Field(
        default=None,
        ge=1000,
        le=100_000_000,
        description="Trần token tối đa tùy chọn cho từng phiên con (>= 1.000; bỏ trống để tự tính theo công thức chuẩn).",
    )


class BatchGroupRead(BaseModel):
    """Thông tin một nhóm con được tách tự động trong đợt chạy Multi-Session."""

    group_index: int
    session_id: int | str
    persona_ids: list[int | str]


class BatchRunRead(BaseModel):
    """Phản hồi khi khởi chạy thành công các phiên thảo luận song song của một Campaign."""

    campaign_id: int | str
    batch_id: str
    total_groups: int
    total_personas: int
    groups: list[BatchGroupRead]
    sessions: list[SessionRead]


class AggregateReportRead(BaseModel):
    """Báo cáo tổng hợp đa nhóm của một Campaign (tương thích trực tiếp với AggregateReportPanel FE-10)."""

    campaign_id: int | str
    batch_id: str | None = None
    session_ids: list[int | str] = Field(default_factory=list)
    total_groups: int
    total_sessions: int
    total_personas: int
    purchase_intent_rate: float = Field(..., ge=0.0, le=100.0)
    average_purchase_intent_rate: float = Field(..., ge=0.0, le=100.0)
    decision_breakdown: DecisionBreakdown
    top_pros: list[ReportPoint] = Field(default_factory=list)
    top_cons: list[ReportPoint] = Field(default_factory=list)


class CompareSessionSnapshot(BaseModel):
    """Ảnh chụp số liệu và kết luận của 1 phiên trong bảng so sánh A/B (US-08)."""

    session_id: int | str
    campaign_id: int | str
    product_name: str
    price: str
    message: str
    purchase_intent_rate: float = Field(..., ge=0.0, le=100.0)
    overall_sentiment: SentimentType
    decision_breakdown: DecisionBreakdown
    pros: list[ReportPoint] = Field(default_factory=list)
    cons: list[ReportPoint] = Field(default_factory=list)


class SessionCompareRead(BaseModel):
    """Kết quả đối chiếu cạnh nhau giữa Phiên A và Phiên B (tương thích /compare FE-10)."""

    session_a: CompareSessionSnapshot
    session_b: CompareSessionSnapshot
    purchase_intent_delta: float
    winner: Literal["a", "b", "tie"]
    conclusion: str
    unique_pros_a: list[str] = Field(default_factory=list)
    unique_cons_a: list[str] = Field(default_factory=list)
    unique_pros_b: list[str] = Field(default_factory=list)
    unique_cons_b: list[str] = Field(default_factory=list)
