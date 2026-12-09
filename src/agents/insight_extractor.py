"""Insight Extractor — tổng hợp báo cáo Focus Group có kiểm chứng trích dẫn (anti-hallucination)."""

from __future__ import annotations

import json
import logging
import os
import re
from typing import Any

from dotenv import load_dotenv
from langchain_core.messages import HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI

from src.agents.llm_reliability import (
    get_fallback_model_name,
    get_langfuse_callbacks,
    invoke_with_retry_and_fallback,
)
from src.models.schemas import DecisionBreakdown, RecommendedFix, ReportExtracted, ReportPoint

load_dotenv()

logger = logging.getLogger(__name__)
_VALID_DECISIONS = ("buy", "consider", "not_buy")
_VALID_SENTIMENTS = ("positive", "neutral", "negative")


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
        recommended_fixes=list(report.recommended_fixes),
    )


def _sanitize_recommended_fixes(raw_fixes: Any) -> list[RecommendedFix]:
    """Chuẩn hóa danh sách recommended_fixes, bỏ qua phần tử lỗi/thiếu trường để không crash."""
    if not isinstance(raw_fixes, list):
        return []
    cleaned: list[RecommendedFix] = []
    for item in raw_fixes:
        if isinstance(item, RecommendedFix):
            title = item.title.strip()
            reason = item.reason.strip()
            if title and reason:
                cleaned.append(
                    RecommendedFix(
                        title=title,
                        new_price=item.new_price.strip() if isinstance(item.new_price, str) and item.new_price.strip() else None,
                        new_message=item.new_message.strip() if isinstance(item.new_message, str) and item.new_message.strip() else None,
                        reason=reason,
                    )
                )
        elif isinstance(item, dict):
            title = str(item.get("title") or "").strip()
            reason = str(item.get("reason") or "").strip()
            if not title or not reason:
                continue
            raw_price = item.get("new_price")
            raw_msg = item.get("new_message")
            cleaned.append(
                RecommendedFix(
                    title=title,
                    new_price=str(raw_price).strip() if raw_price is not None and str(raw_price).strip() else None,
                    new_message=str(raw_msg).strip() if raw_msg is not None and str(raw_msg).strip() else None,
                    reason=reason,
                )
            )
        if len(cleaned) >= 3:
            break
    return cleaned


def _parse_report_safely(raw_payload: Any) -> ReportExtracted:
    """Parse linh hoạt output từ LLM (BaseModel, dict hoặc JSON string) kèm fallback an toàn."""
    if isinstance(raw_payload, ReportExtracted):
        return ReportExtracted(
            overall_sentiment=raw_payload.overall_sentiment,
            pros=raw_payload.pros,
            cons=raw_payload.cons,
            recommended_fixes=_sanitize_recommended_fixes(raw_payload.recommended_fixes),
        )

    data: Any = raw_payload
    if isinstance(data, str):
        text = data.strip()
        fenced = re.search(r"```(?:json)?\s*(.*?)```", text, flags=re.DOTALL | re.IGNORECASE)
        if fenced:
            text = fenced.group(1).strip()
        try:
            data = json.loads(text)
        except json.JSONDecodeError:
            logger.warning("insight_extractor nhận JSON không hợp lệ; dùng fallback rỗng.")
            return ReportExtracted(overall_sentiment="neutral", pros=[], cons=[], recommended_fixes=[])

    if not isinstance(data, dict):
        logger.warning("insight_extractor nhận payload không phải dict/model; dùng fallback rỗng.")
        return ReportExtracted(overall_sentiment="neutral", pros=[], cons=[], recommended_fixes=[])

    sentiment = data.get("overall_sentiment")
    if sentiment not in _VALID_SENTIMENTS:
        sentiment = "neutral"

    def _safe_points(raw_points: Any) -> list[ReportPoint]:
        if not isinstance(raw_points, list):
            return []
        out: list[ReportPoint] = []
        for p in raw_points:
            try:
                out.append(p if isinstance(p, ReportPoint) else ReportPoint.model_validate(p))
            except Exception:  # noqa: BLE001
                continue
        return out

    return ReportExtracted(
        overall_sentiment=sentiment,
        pros=_safe_points(data.get("pros")),
        cons=_safe_points(data.get("cons")),
        recommended_fixes=_sanitize_recommended_fixes(data.get("recommended_fixes")),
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
        "- `cons`: danh sách điểm tiêu cực / rào cản nổi bật\n"
        "- `recommended_fixes`: danh sách 2-3 gợi ý hành động cụ thể (Actionable Fix-It) "
        "dựa trực tiếp trên các điểm chê/phản biện nổi bật để cải thiện sản phẩm, mức giá hoặc thông điệp. "
        "Mỗi phần tử gồm: `title` (tên phương án ngắn gọn), `new_price` (mức giá đề xuất mới hoặc null nếu giữ nguyên), "
        "`new_message` (thông điệp quảng cáo đề xuất mới hoặc null nếu giữ nguyên), `reason` (lý do thực tế gắn với phản hồi của khách hàng).\n\n"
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
            raw_msg = result.get("raw")
            token_used += _extract_total_tokens(raw_msg)
            if result.get("parsing_error") is None and result["parsed"] is not None:
                return _parse_report_safely(result["parsed"])
            raw_content = getattr(raw_msg, "content", None)
            if isinstance(raw_content, str) and raw_content.strip():
                logger.warning(
                    "Structured output parse lỗi (%s); thử parse fallback từ raw content.",
                    result.get("parsing_error"),
                )
                return _parse_report_safely(raw_content)
            raise ValueError(f"Lỗi parse structured output: {result.get('parsing_error')}")

        return _parse_report_safely(result)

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
        "recommended_fixes": [f.model_dump() for f in validated_report.recommended_fixes],
        "token_used": token_used,
    }
