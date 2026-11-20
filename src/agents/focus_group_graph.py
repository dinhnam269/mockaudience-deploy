"""Focus Group LangGraph — state, moderator node, persona node, and routing for MockAudience."""

from __future__ import annotations

import base64
import mimetypes
import os
from pathlib import Path
from typing import Any, Literal, TypedDict

from dotenv import load_dotenv
from langchain_core.messages import HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI
from langgraph.graph import END, StateGraph
from dotenv import load_dotenv
from langchain_core.messages import HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI
from langgraph.graph import END, StateGraph

from src.models.schemas import AgentTurnOutput

load_dotenv()


class FocusGroupState(TypedDict, total=False):
    """State schema cho phiên thảo luận nhóm tập trung (Focus Group)."""

    campaign: dict  # product_name, description, price, message, image_urls
    personas: list[dict]  # Danh sách persona theo schema PersonaRead / PersonaCreate
    rounds: int  # Mặc định 3
    current_round: int  # Bắt đầu từ 1
    current_speaker_idx: int  # Bắt đầu từ 0
    round_prompt: str
    messages: list[dict]  # [{persona_id, persona_name, round_number, content, decision}]
    token_used: int
    max_tokens: int | None


def moderator_node(state: FocusGroupState) -> dict:
    """Sinh câu dẫn cho từng vòng thảo luận (hardcode để tiết kiệm token, không gọi LLM)."""
    rounds = state.get("rounds", 3)
    current_round = state.get("current_round", 1)

    if rounds == 1:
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

    return {
        "round_prompt": round_prompt,
    }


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


def _format_history(messages: list[dict]) -> str:
    """Định dạng lịch sử thảo luận trước đó để đưa vào prompt."""
    if not messages:
        return "(Chưa có ý kiến nào trước đó)"
    lines = [
        f"- [Vòng {m.get('round_number', '?')}] {m.get('persona_name', 'Ẩn danh')}: {m.get('content', '')}"
        for m in messages
    ]
    return "\n".join(lines)


def persona_agent_node(state: FocusGroupState) -> dict:
    """Node đóng vai từng persona phản hồi chiến dịch sản phẩm (hỗ trợ OpenAI Vision)."""
    personas = state.get("personas", [])
    if not personas:
        raise ValueError("Danh sách personas không được rỗng.")

    idx = state.get("current_speaker_idx", 0)
    persona = personas[idx]
    campaign = state.get("campaign", {})
    rounds = state.get("rounds", 3)
    current_round = state.get("current_round", 1)
    round_prompt = state.get("round_prompt", "")
    history = state.get("messages", [])
    token_used = state.get("token_used", 0)

    persona_id = persona.get("id", idx)
    persona_name = persona["name"]
    persona_sys_prompt = persona.get("system_prompt", "")
    pain_points = persona.get("pain_points", [])
    speaking_style = persona.get("speaking_style", "")

    pain_points_text = ", ".join(pain_points) if pain_points else "Không có"
    system_content = (
        f"{persona_sys_prompt}\n\n"
        f"Thông tin bổ sung về nhân vật ({persona_name}):\n"
        f"- Điểm đau / rào cản mua hàng: {pain_points_text}\n"
        f"- Phong cách nói chuyện: {speaking_style}\n\n"
        "Yêu cầu bắt buộc: Luôn giữ đúng vai nhân vật, trả lời ngắn gọn 2-4 câu tự nhiên "
        "bằng tiếng Việt, đúng giọng điệu đời thường, tuyệt đối không nói giọng trợ lý AI hay văn mẫu."
    )

    product_block = (
        f"Thông tin sản phẩm cần đánh giá:\n"
        f"- Tên sản phẩm: {campaign.get('product_name', '')}\n"
        f"- Mô tả: {campaign.get('description') or 'Không có'}\n"
        f"- Mức giá: {campaign.get('price', '')}\n"
        f"- Thông điệp quảng cáo: {campaign.get('message', '')}\n\n"
        f"Diễn biến thảo luận trước đó:\n{_format_history(history)}\n\n"
        f"Câu hỏi từ điều phối viên:\n{round_prompt}"
    )

    user_content: list[dict[str, Any]] = [{"type": "text", "text": product_block}]
    for img_url in campaign.get("image_urls", []):
        user_content.append(
            {
                "type": "image_url",
                "image_url": {"url": image_to_data_url(img_url)},
            }
        )

    llm = _get_persona_llm()
    llm_messages = [
        SystemMessage(content=system_content),
        HumanMessage(content=user_content),
    ]

    if current_round < rounds:
        ai_msg = llm.invoke(llm_messages)
        content = str(ai_msg.content).strip()
        decision = None
        turn_tokens = _extract_total_tokens(ai_msg)
    else:
        structured_llm = llm.with_structured_output(AgentTurnOutput, include_raw=True)
        result = structured_llm.invoke(llm_messages)
        parsed: AgentTurnOutput = result["parsed"]
        raw_msg = result.get("raw")
        content = parsed.content.strip()
        decision = parsed.decision
        turn_tokens = _extract_total_tokens(raw_msg)

    new_message = {
        "persona_id": persona_id,
        "persona_name": persona_name,
        "round_number": current_round,
        "content": content,
        "decision": decision,
    }
    updated_messages = [*history, new_message]

    next_idx = idx + 1
    next_round = current_round
    if next_idx >= len(personas):
        next_idx = 0
        next_round += 1

    return {
        "messages": updated_messages,
        "current_speaker_idx": next_idx,
        "current_round": next_round,
        "token_used": token_used + turn_tokens,
    }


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
) -> FocusGroupState:
    """Khởi tạo FocusGroupState chuẩn để gọi focus_group_graph.invoke() hoặc .stream()."""
    return {
        "campaign": campaign,
        "personas": personas,
        "rounds": rounds,
        "current_round": 1,
        "current_speaker_idx": 0,
        "round_prompt": "",
        "messages": [],
        "token_used": 0,
        "max_tokens": max_tokens,
    }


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


def _format_history(messages: list[dict]) -> str:
    """Định dạng lịch sử thảo luận trước đó để đưa vào prompt."""
    if not messages:
        return "(Chưa có ý kiến nào trước đó)"
    lines = [
        f"- [Vòng {m.get('round_number', '?')}] {m.get('persona_name', 'Ẩn danh')}: {m.get('content', '')}"
        for m in messages
    ]
    return "\n".join(lines)


def persona_agent_node(state: FocusGroupState) -> dict:
    """Node đóng vai từng persona phản hồi chiến dịch sản phẩm (hỗ trợ OpenAI Vision)."""
    personas = state.get("personas", [])
    if not personas:
        raise ValueError("Danh sách personas không được rỗng.")

    idx = state.get("current_speaker_idx", 0)
    persona = personas[idx]
    campaign = state.get("campaign", {})
    rounds = state.get("rounds", 3)
    current_round = state.get("current_round", 1)
    round_prompt = state.get("round_prompt", "")
    history = state.get("messages", [])
    token_used = state.get("token_used", 0)

    persona_id = persona.get("id", idx)
    persona_name = persona["name"]
    persona_sys_prompt = persona.get("system_prompt", "")
    pain_points = persona.get("pain_points", [])
    speaking_style = persona.get("speaking_style", "")

    pain_points_text = ", ".join(pain_points) if pain_points else "Không có"
    system_content = (
        f"{persona_sys_prompt}\n\n"
        f"Thông tin bổ sung về nhân vật ({persona_name}):\n"
        f"- Điểm đau / rào cản mua hàng: {pain_points_text}\n"
        f"- Phong cách nói chuyện: {speaking_style}\n\n"
        "Yêu cầu bắt buộc: Luôn giữ đúng vai nhân vật, trả lời ngắn gọn 2-4 câu tự nhiên "
        "bằng tiếng Việt, đúng giọng điệu đời thường, tuyệt đối không nói giọng trợ lý AI hay văn mẫu."
    )

    product_block = (
        f"Thông tin sản phẩm cần đánh giá:\n"
        f"- Tên sản phẩm: {campaign.get('product_name', '')}\n"
        f"- Mô tả: {campaign.get('description') or 'Không có'}\n"
        f"- Mức giá: {campaign.get('price', '')}\n"
        f"- Thông điệp quảng cáo: {campaign.get('message', '')}\n\n"
        f"Diễn biến thảo luận trước đó:\n{_format_history(history)}\n\n"
        f"Câu hỏi từ điều phối viên:\n{round_prompt}"
    )

    user_content: list[dict[str, Any]] = [{"type": "text", "text": product_block}]
    for img_url in campaign.get("image_urls", []):
        user_content.append(
            {
                "type": "image_url",
                "image_url": {"url": image_to_data_url(img_url)},
            }
        )

    llm = _get_persona_llm()
    llm_messages = [
        SystemMessage(content=system_content),
        HumanMessage(content=user_content),
    ]

    if current_round < rounds:
        ai_msg = llm.invoke(llm_messages)
        content = str(ai_msg.content).strip()
        decision = None
        turn_tokens = _extract_total_tokens(ai_msg)
    else:
        structured_llm = llm.with_structured_output(AgentTurnOutput, include_raw=True)
        result = structured_llm.invoke(llm_messages)
        parsed: AgentTurnOutput = result["parsed"]
        raw_msg = result.get("raw")
        content = parsed.content.strip()
        decision = parsed.decision
        turn_tokens = _extract_total_tokens(raw_msg)

    new_message = {
        "persona_id": persona_id,
        "persona_name": persona_name,
        "round_number": current_round,
        "content": content,
        "decision": decision,
    }
    updated_messages = [*history, new_message]

    next_idx = idx + 1
    next_round = current_round
    if next_idx >= len(personas):
        next_idx = 0
        next_round += 1

    return {
        "messages": updated_messages,
        "current_speaker_idx": next_idx,
        "current_round": next_round,
        "token_used": token_used + turn_tokens,
    }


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
) -> FocusGroupState:
    """Khởi tạo FocusGroupState chuẩn để gọi focus_group_graph.invoke() hoặc .stream()."""
    return {
        "campaign": campaign,
        "personas": personas,
        "rounds": rounds,
        "current_round": 1,
        "current_speaker_idx": 0,
        "round_prompt": "",
        "messages": [],
        "token_used": 0,
        "max_tokens": max_tokens,
    }
