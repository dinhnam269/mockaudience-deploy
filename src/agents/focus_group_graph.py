"""Focus Group LangGraph — state, moderator node, persona node, and routing for MockAudience."""

from __future__ import annotations

import asyncio
import base64
import inspect
import logging
import mimetypes
import os
from collections.abc import Coroutine
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any, Literal, TypedDict, TypeVar

from dotenv import load_dotenv
from langchain_core.messages import HumanMessage, SystemMessage
from langchain_core.runnables import RunnableConfig
from langchain_openai import ChatOpenAI
from langgraph.graph import END, StateGraph
from pydantic import BaseModel

from src.agents.focus_group_guardrails import check_output_guardrails
from src.agents.llm_reliability import (
    ainvoke_with_retry_and_fallback,
    get_fallback_model_name,
    get_langfuse_callbacks,
)
from src.models.schemas import AgentTurnOutput, EmotionType

load_dotenv()

logger = logging.getLogger(__name__)
_T = TypeVar("_T")
_MAX_GUARDRAIL_RETRIES = 3
_DEFAULT_PERSONA_TIMEOUT_SEC = 45.0


class _IntermediateTurnOutput(BaseModel):
    """Structured output cho các vòng thảo luận trước vòng cuối (tiết kiệm 1 request)."""

    content: str
    emotion: EmotionType = "neutral"


class FocusGroupState(TypedDict, total=False):
    """State schema cho phiên thảo luận nhóm tập trung (Focus Group)."""

    campaign: dict  # product_name, description, price, message, image_urls, competitor_info
    competitor_info: dict | str | None
    personas: list[dict]  # Danh sách persona theo schema PersonaRead / PersonaCreate
    rounds: int  # Mặc định 3
    current_round: int  # Bắt đầu từ 1
    current_speaker_idx: int  # Bắt đầu từ 0
    round_prompt: str
    messages: list[dict]  # [{persona_id, persona_name, round_number, content, decision}]
    token_used: int
    max_tokens: int | None
    retry_count: int
    guardrail_feedback: str | None
    interject_question: str | None
    interject_fetcher: Any


def moderator_node(state: FocusGroupState) -> dict:
    """Sinh câu dẫn cho từng vòng thảo luận (hardcode để tiết kiệm token, không gọi LLM)."""
    rounds = state.get("rounds", 3)
    current_round = state.get("current_round", 1)
    interject = (state.get("interject_question") or "").strip()
    fetched_interject: str | None = None

    if not interject and state.get("current_speaker_idx", 0) == 0:
        fetcher = state.get("interject_fetcher")
        if callable(fetcher):
            raw = fetcher()
            if isinstance(raw, str) and raw.strip():
                interject = raw.strip()
                fetched_interject = interject

    if interject:
        round_prompt = f"Câu hỏi trọng tâm từ điều phối viên: {interject}"
        if current_round >= rounds:
            round_prompt += " Hãy trả lời trực tiếp câu hỏi này và chốt rõ quyết định (`buy` / `consider` / `not_buy`)."
    elif rounds == 1:
        round_prompt = (
            "Vòng thảo luận duy nhất: Hãy chia sẻ ấn tượng đầu tiên của bạn về thiết kế, "
            "thông điệp và mức giá của sản phẩm, đồng thời chốt rõ quyết định cuối cùng "
            "(`buy` / `consider` / `not_buy`) kèm lý do cốt lõi."
        )
    elif current_round == 1:
        round_prompt = (
            "Vòng 1 — Ấn tượng đầu tiên: Hãy chia sẻ cảm nhận ban đầu của bạn về thiết kế, "
            "thông điệp quảng cáo và mức giá của sản phẩm."
        )
    elif current_round >= rounds:
        round_prompt = (
            f"Vòng {current_round} (Vòng cuối) — Chốt quyết định: Dựa trên toàn bộ thảo luận, "
            "hãy chốt rõ quyết định của bạn (`buy` / `consider` / `not_buy`) kèm lý do cốt lõi."
        )
    else:
        round_prompt = (
            f"Vòng {current_round} — Thảo luận & Phản biện: Hãy đọc ý kiến của những người tham gia trước, "
            "sau đó phản biện hoặc đồng tình theo góc nhìn, nhu cầu và túi tiền riêng của bạn."
        )

    out: dict[str, Any] = {
        "round_prompt": round_prompt,
    }
    if fetched_interject:
        out["interject_question"] = fetched_interject
    return out


def should_continue(state: FocusGroupState) -> Literal["end", "continue"]:
    """Điều hướng tiếp tục hay kết thúc phiên thảo luận dựa trên số vòng và ngân sách token."""
    rounds = state.get("rounds", 3)
    current_round = state.get("current_round", 1)
    token_used = state.get("token_used", 0)
    max_tokens = state.get("max_tokens")

    if current_round > rounds:
        return "end"
    if max_tokens is not None and token_used >= max_tokens:
        return "end"
    return "continue"


_IMAGE_MIME_TYPES = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
}


def image_to_data_url(image_path: str) -> str:
    """Chuyển đường dẫn ảnh local (.jpg/.png) thành base64 data URL; giữ nguyên URL http(s)/data."""
    if image_path.startswith(("http://", "https://", "data:")):
        return image_path

    path = Path(image_path)
    if not path.is_file():
        raise FileNotFoundError(f"Không tìm thấy file ảnh: {image_path}")

    suffix = path.suffix.lower()
    mime_type = _IMAGE_MIME_TYPES.get(suffix)
    if mime_type is None:
        guessed, _ = mimetypes.guess_type(str(path))
        if not guessed or not guessed.startswith("image/"):
            raise ValueError(f"Định dạng ảnh không được hỗ trợ: {image_path}")
        mime_type = guessed

    encoded = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime_type};base64,{encoded}"


def _extract_total_tokens(message: Any) -> int:
    """Lấy tổng số token đã dùng từ AIMessage metadata."""
    if message is None:
        return 0
    usage_meta = getattr(message, "usage_metadata", None)
    if isinstance(usage_meta, dict) and "total_tokens" in usage_meta:
        return int(usage_meta["total_tokens"] or 0)
    resp_meta = getattr(message, "response_metadata", None)
    if isinstance(resp_meta, dict):
        token_usage = resp_meta.get("token_usage") or resp_meta.get("usage") or {}
        if isinstance(token_usage, dict) and "total_tokens" in token_usage:
            return int(token_usage["total_tokens"] or 0)
    return 0


def _get_persona_llm() -> ChatOpenAI:
    """Khởi tạo model gpt-4o-mini (MODEL_CLASSIFY) cho persona_agent_node."""
    return ChatOpenAI(
        model=os.getenv("MODEL_CLASSIFY", "gpt-4o-mini"),
        temperature=0.7,
    )


def _get_fallback_persona_llm() -> ChatOpenAI:
    """Khởi tạo model dự phòng (MODEL_GENERATE) cho persona_agent_node."""
    return ChatOpenAI(
        model=get_fallback_model_name(),
        temperature=0.7,
    )


def _format_history(messages: list[dict]) -> str:
    """Định dạng lịch sử thảo luận trước đó để đưa vào prompt."""
    if not messages:
        return "(Chưa có ý kiến nào trước đó)"
    lines = [
        f"- [Vòng {m.get('round_number', '?')}] {m.get('persona_name', 'Ẩn danh')}: {m.get('content', '')}"
        for m in messages
    ]
    return "\n".join(lines)


def _format_competitor_info(competitor_info: Any) -> str:
    """Chuẩn hóa thông tin đối thủ cạnh tranh (str, dict hoặc Pydantic model) thành chuỗi ngữ cảnh."""
    if competitor_info is None:
        return ""
    if isinstance(competitor_info, BaseModel):
        competitor_info = competitor_info.model_dump()
    if isinstance(competitor_info, str):
        return competitor_info.strip()
    if isinstance(competitor_info, dict):
        name = str(competitor_info.get("name") or "").strip()
        price = str(competitor_info.get("price") or "").strip()
        highlights = str(competitor_info.get("highlights") or "").strip()
        parts: list[str] = []
        if name:
            parts.append(f"Tên đối thủ: {name}")
        if price:
            parts.append(f"Mức giá đối thủ: {price}")
        if highlights:
            parts.append(f"Điểm nổi bật: {highlights}")
        return " | ".join(parts)
    return str(competitor_info).strip()


def _get_persona_timeout_seconds() -> float:
    """Thời gian chờ tối đa (giây) cho mỗi lượt gọi LLM của 1 persona."""
    raw = os.getenv("PERSONA_TURN_TIMEOUT_SEC", "").strip()
    if raw:
        try:
            val = float(raw)
            if val > 0:
                return val
        except ValueError:
            pass
    return _DEFAULT_PERSONA_TIMEOUT_SEC


def _merge_callbacks(config: RunnableConfig | None) -> dict[str, Any] | None:
    """Gộp callback truyền từ graph config (vd SessionUsage) và Langfuse callbacks."""
    merged: list[Any] = []
    if isinstance(config, dict):
        cfg_callbacks = config.get("callbacks")
        if isinstance(cfg_callbacks, list):
            merged.extend(cfg_callbacks)
        elif hasattr(cfg_callbacks, "handlers"):
            merged.extend(cfg_callbacks.handlers)
        elif cfg_callbacks is not None:
            merged.append(cfg_callbacks)
    for cb in get_langfuse_callbacks():
        if cb not in merged:
            merged.append(cb)
    return {"callbacks": merged} if merged else None


async def _acall_structured(
    structured_llm: Any,
    llm_messages: list[Any],
    config: dict[str, Any] | None,
) -> Any:
    """Gọi structured LLM bất đồng bộ; hỗ trợ cả Runnable thật lẫn MagicMock sync trong test."""
    ainvoke_fn = getattr(structured_llm, "ainvoke", None)
    if inspect.iscoroutinefunction(ainvoke_fn):
        return await ainvoke_fn(llm_messages, config=config)
    return await asyncio.to_thread(structured_llm.invoke, llm_messages, config=config)


def _run_async(coro: Coroutine[Any, Any, _T]) -> _T:
    """Chạy coroutine an toàn dù thread hiện tại đã có event loop hay chưa."""
    try:
        asyncio.get_running_loop()
    except RuntimeError:
        return asyncio.run(coro)
    with ThreadPoolExecutor(max_workers=1) as executor:
        return executor.submit(asyncio.run, coro).result()


def _build_persona_system_content(persona: dict) -> str:
    """Tạo system prompt chuẩn cho 1 persona."""
    persona_name = persona["name"]
    persona_sys_prompt = persona.get("system_prompt", "")
    pain_points = persona.get("pain_points", [])
    speaking_style = persona.get("speaking_style", "")
    income_level = persona.get("income_level", "")
    pain_points_text = ", ".join(pain_points) if pain_points else "Không có"

    return (
        f"{persona_sys_prompt}\n\n"
        f"Thông tin bổ sung về nhân vật ({persona_name}):\n"
        f"- Mức thu nhập: {income_level or 'Trung bình'}\n"
        f"- Điểm đau / rào cản mua hàng: {pain_points_text}\n"
        f"- Phong cách nói chuyện: {speaking_style}\n\n"
        "Yêu cầu bắt buộc: Luôn giữ đúng vai nhân vật, trả lời ngắn gọn 2-4 câu tự nhiên 100% "
        "bằng tiếng Việt đời thường (không chèn từ tiếng Anh như buy/consider/not_buy vào lời thoại), "
        "đánh giá khách quan cả lợi ích lẫn rào cản gắn với mức thu nhập và nhu cầu thực tế của bản thân; "
        "tuyệt đối không nói giọng trợ lý AI hay văn mẫu."
    )


def _build_fallback_message(
    persona_id: Any,
    persona_name: str,
    current_round: int,
    rounds: int,
    retry_count: int,
    content: str,
    decision: Any = None,
) -> dict[str, Any]:
    """Tạo message dự phòng khi persona gặp lỗi, timeout hoặc vượt quá số lần sửa guardrail."""
    final_decision = decision
    if final_decision is None and current_round >= rounds:
        final_decision = "consider"
    return {
        "persona_id": persona_id,
        "persona_name": persona_name,
        "round_number": current_round,
        "content": content,
        "decision": final_decision,
        "emotion": "neutral",
        "is_blocked": True,
        "retry_count": retry_count,
    }


async def _run_single_persona_async(
    idx: int,
    persona: dict,
    campaign: dict,
    history: list[dict],
    round_prompt: str,
    current_round: int,
    rounds: int,
    image_parts: list[dict[str, Any]],
    call_config: dict[str, Any] | None,
    initial_guardrail_feedback: str | None = None,
    competitor_info: Any = None,
) -> tuple[dict[str, Any], int]:
    """Thực thi bất đồng bộ lượt phản hồi của 1 persona (kèm retry guardrail và fallback lỗi/timeout)."""
    persona_id = persona.get("id", idx)
    persona_name = persona["name"]
    system_content = _build_persona_system_content(persona)
    raw_doc_text = (campaign.get("document_text") or "").strip()
    doc_section = (
        f"\n- Tài liệu / Thông số đính kèm:\n{raw_doc_text[:4000]}\n"
        if raw_doc_text
        else ""
    )
    competitor_text = _format_competitor_info(
        competitor_info if competitor_info is not None else campaign.get("competitor_info")
    )
    competitor_section = (
        f"\n- Thông tin đối thủ cạnh tranh:\n{competitor_text}\n"
        "  (Hãy chủ động so sánh trực tiếp mức giá và giá trị của sản phẩm đang đánh giá với đối thủ này khi phản biện.)"
        if competitor_text
        else ""
    )
    history_text = _format_history(history)

    llm = _get_persona_llm()
    fallback_llm = _get_fallback_persona_llm()
    schema = _IntermediateTurnOutput if current_round < rounds else AgentTurnOutput
    structured_llm = llm.with_structured_output(schema, include_raw=True)
    fallback_structured = fallback_llm.with_structured_output(schema, include_raw=True)
    timeout_sec = _get_persona_timeout_seconds()

    turn_tokens = 0
    guardrail_feedback = initial_guardrail_feedback
    last_decision: Any = None

    for attempt in range(_MAX_GUARDRAIL_RETRIES + 1):
        feedback_note = (
            f"\n\nLưu ý sửa lỗi từ lượt trước: {guardrail_feedback}. Hãy trả lời lại tự nhiên, đúng vai nhân vật."
            if guardrail_feedback
            else ""
        )
        product_block = (
            f"Thông tin sản phẩm cần đánh giá:\n"
            f"- Tên sản phẩm: {campaign.get('product_name', '')}\n"
            f"- Mô tả: {campaign.get('description') or 'Không có'}\n"
            f"- Mức giá: {campaign.get('price', '')}\n"
            f"- Thông điệp quảng cáo: {campaign.get('message', '')}"
            f"{doc_section}"
            f"{competitor_section}\n\n"
            f"Diễn biến thảo luận trước đó:\n{history_text}\n\n"
            f"Câu hỏi từ điều phối viên:\n{round_prompt}{feedback_note}"
        )
        user_content: list[dict[str, Any]] = [{"type": "text", "text": product_block}, *image_parts]
        llm_messages = [
            SystemMessage(content=system_content),
            HumanMessage(content=user_content),
        ]

        try:
            result = await ainvoke_with_retry_and_fallback(
                lambda: _acall_structured(structured_llm, llm_messages, call_config),
                lambda: _acall_structured(fallback_structured, llm_messages, call_config),
                timeout_seconds=timeout_sec,
            )
        except Exception as exc:  # noqa: BLE001
            logger.warning(
                "Persona %s lỗi/timeout ở vòng %d: %s — dùng fallback message.",
                persona_name,
                current_round,
                type(exc).__name__,
            )
            return (
                _build_fallback_message(
                    persona_id=persona_id,
                    persona_name=persona_name,
                    current_round=current_round,
                    rounds=rounds,
                    retry_count=attempt,
                    content=f"{persona_name} tạm thời chưa thể phản hồi ở vòng này.",
                    decision=last_decision,
                ),
                turn_tokens,
            )

        parsed = result["parsed"]
        raw_msg = result.get("raw")
        turn_tokens += _extract_total_tokens(raw_msg)
        content = parsed.content.strip()
        decision = None if current_round < rounds else parsed.decision
        last_decision = decision
        emotion: EmotionType = parsed.emotion

        is_valid, reason = await asyncio.to_thread(check_output_guardrails, content, persona, history)
        if is_valid:
            return (
                {
                    "persona_id": persona_id,
                    "persona_name": persona_name,
                    "round_number": current_round,
                    "content": content,
                    "decision": decision,
                    "emotion": emotion,
                    "is_blocked": False,
                    "retry_count": attempt,
                },
                turn_tokens,
            )

        guardrail_feedback = reason

    return (
        _build_fallback_message(
            persona_id=persona_id,
            persona_name=persona_name,
            current_round=current_round,
            rounds=rounds,
            retry_count=_MAX_GUARDRAIL_RETRIES,
            content=f"{persona_name} đang suy nghĩ thêm...",
            decision=last_decision,
        ),
        turn_tokens,
    )


async def _run_round_personas_async(
    active_personas: list[tuple[int, dict]],
    campaign: dict,
    history: list[dict],
    round_prompt: str,
    current_round: int,
    rounds: int,
    image_parts: list[dict[str, Any]],
    call_config: dict[str, Any] | None,
    guardrail_feedback: str | None = None,
    competitor_info: Any = None,
) -> tuple[list[dict[str, Any]], int]:
    """Chạy đồng thời tất cả persona trong cùng 1 vòng thảo luận bằng asyncio.gather."""
    tasks = [
        _run_single_persona_async(
            idx=idx,
            persona=persona,
            campaign=campaign,
            history=history,
            round_prompt=round_prompt,
            current_round=current_round,
            rounds=rounds,
            image_parts=image_parts,
            call_config=call_config,
            initial_guardrail_feedback=guardrail_feedback,
            competitor_info=competitor_info,
        )
        for idx, persona in active_personas
    ]
    results = await asyncio.gather(*tasks, return_exceptions=True)

    round_messages: list[dict[str, Any]] = []
    round_tokens = 0
    for (idx, persona), item in zip(active_personas, results):
        if isinstance(item, BaseException):
            persona_name = persona.get("name", f"Persona {idx}")
            logger.error(
                "Lỗi không mong đợi ở persona %s vòng %d: %s",
                persona_name,
                current_round,
                type(item).__name__,
            )
            round_messages.append(
                _build_fallback_message(
                    persona_id=persona.get("id", idx),
                    persona_name=persona_name,
                    current_round=current_round,
                    rounds=rounds,
                    retry_count=0,
                    content=f"{persona_name} tạm thời chưa thể phản hồi ở vòng này.",
                )
            )
            continue
        msg, tokens = item
        round_messages.append(msg)
        round_tokens += tokens

    return round_messages, round_tokens


def persona_agent_node(state: FocusGroupState, config: RunnableConfig = None) -> dict:  # type: ignore[assignment]
    """Node chạy song song các persona trong cùng 1 vòng thảo luận bằng asyncio.gather."""
    personas = state.get("personas", [])
    if not personas:
        raise ValueError("Danh sách personas không được rỗng.")

    start_idx = state.get("current_speaker_idx", 0)
    if start_idx >= len(personas):
        start_idx = 0
    active_personas = list(enumerate(personas))[start_idx:]

    campaign = state.get("campaign", {})
    rounds = state.get("rounds", 3)
    current_round = state.get("current_round", 1)
    round_prompt = state.get("round_prompt", "")
    history = state.get("messages", [])
    token_used = state.get("token_used", 0)
    guardrail_feedback = state.get("guardrail_feedback")
    competitor_info = state.get("competitor_info")

    image_parts: list[dict[str, Any]] = [
        {
            "type": "image_url",
            "image_url": {"url": image_to_data_url(img_url), "detail": "low"},
        }
        for img_url in campaign.get("image_urls", [])
    ]
    call_config = _merge_callbacks(config)

    round_messages, round_tokens = _run_async(
        _run_round_personas_async(
            active_personas=active_personas,
            campaign=campaign,
            history=history,
            round_prompt=round_prompt,
            current_round=current_round,
            rounds=rounds,
            image_parts=image_parts,
            call_config=call_config,
            guardrail_feedback=guardrail_feedback,
            competitor_info=competitor_info,
        )
    )

    updated_messages = [*history, *round_messages]
    out: dict[str, Any] = {
        "messages": updated_messages,
        "current_speaker_idx": 0,
        "current_round": current_round + 1,
        "token_used": token_used + round_tokens,
        "retry_count": 0,
        "guardrail_feedback": None,
        "interject_question": None,
    }
    return out


def build_focus_group_graph():
    """Xây dựng và compile LangGraph cho phiên thảo luận Focus Group."""
    builder = StateGraph(FocusGroupState)
    builder.add_node("moderator", moderator_node)
    builder.add_node("persona_agent", persona_agent_node)

    builder.set_entry_point("moderator")
    builder.add_edge("moderator", "persona_agent")
    builder.add_conditional_edges(
        "persona_agent",
        should_continue,
        {
            "continue": "moderator",
            "end": END,
        },
    )
    return builder.compile()


focus_group_graph = build_focus_group_graph()


def init_focus_group_state(
    campaign: dict,
    personas: list[dict],
    rounds: int = 3,
    max_tokens: int | None = None,
    interject_question: str | None = None,
    *,
    current_round: int = 1,
    current_speaker_idx: int = 0,
    messages: list[dict] | None = None,
    token_used: int = 0,
    interject_fetcher: Any = None,
    competitor_info: dict | str | None = None,
) -> FocusGroupState:
    """Khởi tạo FocusGroupState chuẩn để gọi focus_group_graph.invoke() hoặc .stream()."""
    state: FocusGroupState = {
        "campaign": campaign,
        "competitor_info": competitor_info if competitor_info is not None else campaign.get("competitor_info"),
        "personas": personas,
        "rounds": rounds,
        "current_round": current_round,
        "current_speaker_idx": current_speaker_idx,
        "round_prompt": "",
        "messages": list(messages) if messages else [],
        "token_used": token_used,
        "max_tokens": max_tokens,
        "retry_count": 0,
        "guardrail_feedback": None,
        "interject_question": interject_question,
    }
    if interject_fetcher is not None:
        state["interject_fetcher"] = interject_fetcher
    return state

