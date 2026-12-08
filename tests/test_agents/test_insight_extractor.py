"""Unit tests for Actionable Fix-It (recommended_fixes) and safe fallback parsing in insight_extractor."""

from __future__ import annotations

from types import SimpleNamespace
from unittest.mock import patch

from langchain_core.messages import AIMessage

from src.agents.insight_extractor import extract_insights, validate_citations
from src.models.schemas import RecommendedFix, ReportExtracted, ReportPoint


def _sample_messages() -> list[dict]:
    return [
        {
            "id": 1,
            "round_number": 1,
            "persona_id": 1,
            "persona_name": "Khánh",
            "content": "Thiết kế đẹp nhưng giá 450.000đ hơi cao.",
            "decision": None,
        },
        {
            "id": 2,
            "round_number": 2,
            "persona_id": 1,
            "persona_name": "Khánh",
            "content": "Nếu giá tầm 350.000đ hoặc có bảo hành 1 đổi 1 thì mình sẽ cân nhắc.",
            "decision": "consider",
        },
    ]


def test_report_extracted_recommended_fixes_backward_compatible():
    """ReportExtracted cũ không truyền recommended_fixes vẫn hợp lệ với mặc định []."""
    report = ReportExtracted(
        overall_sentiment="neutral",
        pros=[ReportPoint(point="Thiết kế đẹp", citations=[1])],
        cons=[ReportPoint(point="Giá hơi cao", citations=[1])],
    )
    assert report.recommended_fixes == []


def test_extract_insights_returns_recommended_fixes():
    """extract_insights trả về đầy đủ recommended_fixes và giữ nguyên qua validate_citations."""
    expected_fixes = [
        RecommendedFix(
            title="Điều chỉnh giá bán khởi điểm",
            new_price="349.000đ",
            new_message=None,
            reason="Khách hàng đánh giá 450.000đ hơi cao so với thu nhập trung bình.",
        ),
        RecommendedFix(
            title="Nhấn mạnh bảo hành 1 đổi 1 trong thông điệp",
            new_price=None,
            new_message="Inox 304 bền bỉ — Bảo hành nắp LED 1 đổi 1 trong 12 tháng",
            reason="Giảm lo ngại hỏng màn hình LED khi rửa bình.",
        ),
    ]
    fake_report = ReportExtracted(
        overall_sentiment="neutral",
        pros=[ReportPoint(point="Thiết kế đẹp", citations=[1])],
        cons=[ReportPoint(point="Giá 450.000đ hơi cao", citations=[1]), ReportPoint(point="Bịa đặt", citations=[999])],
        recommended_fixes=expected_fixes,
    )
    cleaned = validate_citations(fake_report, {"1", "2"})
    assert len(cleaned.cons) == 1
    assert len(cleaned.recommended_fixes) == 2

    class _FakeStructured:
        def invoke(self, messages, config=None):
            return {
                "parsed": fake_report,
                "raw": AIMessage(
                    content="",
                    usage_metadata={"input_tokens": 50, "output_tokens": 40, "total_tokens": 90},
                ),
            }

    fake_llm = SimpleNamespace(with_structured_output=lambda *args, **kwargs: _FakeStructured())
    with (
        patch("src.agents.insight_extractor._get_extractor_llm", return_value=fake_llm),
        patch("src.agents.insight_extractor._get_fallback_extractor_llm", return_value=fake_llm),
    ):
        result = extract_insights(_sample_messages())

    assert result["token_used"] == 90
    assert len(result["recommended_fixes"]) == 2
    assert result["recommended_fixes"][0]["title"] == "Điều chỉnh giá bán khởi điểm"
    assert result["recommended_fixes"][0]["new_price"] == "349.000đ"
    assert result["recommended_fixes"][1]["new_message"] is not None


def test_extract_insights_safe_fallback_on_malformed_json_or_missing_fields():
    """Nếu LLM trả parsing_error kèm JSON thiếu trường/sai format, extractor không crash."""
    partial_json = """```json
    {
      "overall_sentiment": "negative",
      "pros": [{"point": "Thiết kế đẹp", "citations": [1]}],
      "cons": [{"point": "Giá cao", "citations": [1]}],
      "recommended_fixes": [
        {"title": "Giảm giá nhẹ", "new_price": "380.000đ", "reason": "Giảm rào cản giá."},
        {"bad_item_missing_title": true}
      ]
    }
    ```"""

    class _FakeBrokenStructured:
        def invoke(self, messages, config=None):
            return {
                "parsed": None,
                "parsing_error": ValueError("schema mismatch"),
                "raw": AIMessage(
                    content=partial_json,
                    usage_metadata={"input_tokens": 40, "output_tokens": 30, "total_tokens": 70},
                ),
            }

    fake_llm = SimpleNamespace(with_structured_output=lambda *args, **kwargs: _FakeBrokenStructured())
    with (
        patch("src.agents.insight_extractor._get_extractor_llm", return_value=fake_llm),
        patch("src.agents.insight_extractor._get_fallback_extractor_llm", return_value=fake_llm),
    ):
        result = extract_insights(_sample_messages())

    assert result["overall_sentiment"] == "negative"
    assert len(result["recommended_fixes"]) == 1
    assert result["recommended_fixes"][0]["title"] == "Giảm giá nhẹ"
    assert result["recommended_fixes"][0]["new_message"] is None

    # Trường hợp raw.content là JSON rác hoàn toàn -> fallback rỗng, không crash
    class _FakeGarbageStructured:
        def invoke(self, messages, config=None):
            return {
                "parsed": None,
                "parsing_error": ValueError("bad json"),
                "raw": AIMessage(
                    content="not json at all {{{",
                    usage_metadata={"input_tokens": 20, "output_tokens": 10, "total_tokens": 30},
                ),
            }

    garbage_llm = SimpleNamespace(with_structured_output=lambda *args, **kwargs: _FakeGarbageStructured())
    with (
        patch("src.agents.insight_extractor._get_extractor_llm", return_value=garbage_llm),
        patch("src.agents.insight_extractor._get_fallback_extractor_llm", return_value=garbage_llm),
    ):
        garbage_result = extract_insights(_sample_messages())

    assert garbage_result["overall_sentiment"] == "neutral"
    assert garbage_result["pros"] == []
    assert garbage_result["cons"] == []
    assert garbage_result["recommended_fixes"] == []
