"""Insight Extractor — tổng hợp báo cáo Focus Group có kiểm chứng trích dẫn (anti-hallucination)."""

from __future__ import annotations

import os
from typing import Any

from dotenv import load_dotenv
from langchain_core.messages import HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI

from src.agents.llm_reliability import (
    get_fallback_model_name,
    get_langfuse_callbacks,
    invoke_with_retry_and_fallback,
)
from src.models.schemas import DecisionBreakdown, ReportExtracted, ReportPoint

load_dotenv()

_VALID_DECISIONS = ("buy", "consider", "not_buy")


def _get_extractor_llm() -> ChatOpenAI:
    """Khởi tạo model gpt-4o-mini (MODEL_CLASSIFY, temperature=0.0) cho insight_extractor."""
    return ChatOpenAI(
        model=os.getenv("MODEL_CLASSIFY", "gpt-4o-mini"),
        temperature=0.0,
    )


def _get_fallback_extractor_llm() -> ChatOpenAI:
    """Khởi tạo model dự phòng (MODEL_GENERATE, temperature=0.0) cho insight_extractor."""
    return ChatOpenAI(
        model=get_fallback_model_name(),
        temperature=0.0,
    )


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


def validate_citations(report: ReportExtracted, valid_message_ids: set[str]) -> ReportExtracted:
    """Lọc bỏ citation ảo và loại bỏ mọi nhận định (pros/cons) không còn trích dẫn hợp lệ."""

    def _filter_points(points: list[ReportPoint]) -> list[ReportPoint]:
        cleaned: list[ReportPoint] = []
        for item in points:
            valid_cids = [cid for cid in item.citations if str(cid) in valid_message_ids]
            if valid_cids:
                cleaned.append(ReportPoint(point=item.point, citations=valid_cids))
        return cleaned

    return ReportExtracted(
        overall_sentiment=report.overall_sentiment,
        pros=_filter_points(report.pros),
        cons=_filter_points(report.cons),
    )


def compute_purchase_metrics(messages: list[dict[str, Any]]) -> tuple[float, DecisionBreakdown]:
    """Tính tỷ lệ ý định mua và phân bổ quyết định bằng Python thuần."""
    counts = {"buy": 0, "consider": 0, "not_buy": 0}
    for msg in messages:
        decision = msg.get("decision")
        if decision in _VALID_DECISIONS:
            counts[decision] += 1

    total = counts["buy"] + counts["consider"] + counts["not_buy"]
    purchase_intent_rate = round(counts["buy"] / total * 100, 1) if total > 0 else 0.0
    breakdown = DecisionBreakdown(
        buy=counts["buy"],
        consider=counts["consider"],
        not_buy=counts["not_buy"],
    )
    return purchase_intent_rate, breakdown


def extract_insights(messages: list[dict[str, Any]]) -> dict[str, Any]:
    """Tổng hợp cảm xúc, điểm cộng/trừ có trích dẫn ID thật và số liệu mua hàng từ phiên thảo luận."""
    formatted_lines: list[str] = []
    valid_message_ids: set[str] = set()

    for idx, msg in enumerate(messages, start=1):
        msg_id = msg.get("id", idx)
        valid_message_ids.add(str(msg_id))
        formatted_lines.append(
            f"[ID: {msg_id}] [Vòng {msg.get('round_number', '?')}] "
            f"{msg.get('persona_name', 'Ẩn danh')}: {msg.get('content', '')}"
        )

    transcript_text = "\n".join(formatted_lines) if formatted_lines else "(Không có tin nhắn nào)"

    system_prompt = (
        "Bạn là chuyên gia phân tích nghiên cứu thị trường. "
        "Hãy đọc toàn bộ biên bản thảo luận Focus Group và tóm tắt:\n"
        "- `overall_sentiment`: 'positive', 'neutral', hoặc 'negative'\n"
        "- `pros`: danh sách điểm tích cực nổi bật\n"
        "- `cons`: danh sách điểm tiêu cực / rào cản nổi bật\n\n"
        "Quy tắc bắt buộc:\n"
        "1. MỖI nhận định trong `pros` và `cons` PHẢI kèm `citations` là danh sách ID tin nhắn "
        "trích xuất chính xác từ phần `[ID: ...]` trong biên bản.\n"
        "2. Tuyệt đối không bịa ID hoặc đưa nhận định không có bằng chứng trong biên bản."
    )

    llm = _get_extractor_llm()
    fallback_llm = _get_fallback_extractor_llm()
    structured_llm = llm.with_structured_output(ReportExtracted, include_raw=True)
    fallback_structured_llm = fallback_llm.with_structured_output(ReportExtracted, include_raw=True)

    llm_messages = [
        SystemMessage(content=system_prompt),
        HumanMessage(content=f"Biên bản thảo luận:\n{transcript_text}"),
    ]

    callbacks = get_langfuse_callbacks()
    config = {"callbacks": callbacks} if callbacks else None
    token_used = 0

    def _call_and_parse(runner: Any) -> ReportExtracted:
        nonlocal token_used
        result = runner.invoke(llm_messages, config=config)
        if isinstance(result, dict) and "parsed" in result:
            token_used += _extract_total_tokens(result.get("raw"))
            if result.get("parsing_error") is not None or result["parsed"] is None:
                raise ValueError(f"Lỗi parse structured output: {result.get('parsing_error')}")
            parsed = result["parsed"]
        else:
            parsed = result

        if not isinstance(parsed, ReportExtracted):
            parsed = ReportExtracted.model_validate(parsed)
        return parsed

    report = invoke_with_retry_and_fallback(
        lambda: _call_and_parse(structured_llm),
        lambda: _call_and_parse(fallback_structured_llm),
    )

    validated_report = validate_citations(report, valid_message_ids)
    purchase_intent_rate, decision_breakdown = compute_purchase_metrics(messages)

    return {
        "purchase_intent_rate": purchase_intent_rate,
        "decision_breakdown": decision_breakdown.model_dump(),
        "overall_sentiment": validated_report.overall_sentiment,
        "pros": [p.model_dump() for p in validated_report.pros],
        "cons": [c.model_dump() for c in validated_report.cons],
        "token_used": token_used,
    }
