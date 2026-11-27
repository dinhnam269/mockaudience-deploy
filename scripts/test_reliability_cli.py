"""CLI test cho llm_reliability (retry + fallback) và document_text / interject_question."""

from __future__ import annotations

import json
import logging
import sys
from pathlib import Path
from unittest.mock import MagicMock

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from src.agents.focus_group_graph import focus_group_graph, init_focus_group_state  # noqa: E402
from src.agents.llm_reliability import get_langfuse_callbacks, invoke_with_retry_and_fallback  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")


def test_mock_retry_and_fallback() -> None:
    print("=== TEST 1: MOCK LỖI PROVIDER (RETRY 3 LẦN -> FALLBACK) ===")
    fn_primary = MagicMock(side_effect=TimeoutError("Simulated OpenAI timeout"))
    fn_fallback = MagicMock(return_value="fallback-response-ok")

    result = invoke_with_retry_and_fallback(fn_primary, fn_fallback, max_retries=3)
    print(f"fn_primary calls={fn_primary.call_count} | fn_fallback calls={fn_fallback.call_count} | result={result}")
    assert fn_primary.call_count == 3, "Phải retry đủ 3 lần trước khi fallback"
    assert fn_fallback.call_count == 1, "Phải gọi fallback đúng 1 lần"
    assert result == "fallback-response-ok"
    assert isinstance(get_langfuse_callbacks(), list)
    print("PASS: Retry 3 lần + fallback thành công!\n")


def test_real_document_and_interject() -> None:
    print("=== TEST 2: CHẠY THẬT FOCUS GROUP VỚI DOCUMENT_TEXT & INTERJECT_QUESTION ===")
    seed_path = ROOT_DIR / "data" / "seed_personas.json"
    raw_personas = json.loads(seed_path.read_text(encoding="utf-8"))[:2]
    personas = [{**p, "id": idx} for idx, p in enumerate(raw_personas, start=1)]

    campaign = {
        "product_name": "Bình giữ nhiệt thông minh SmartFlask",
        "description": "Bình giữ nhiệt inox 304 dung tích 500ml, màn hình LED trên nắp.",
        "price": "450.000đ",
        "message": "Giữ nhiệt chuẩn từng độ — Nhắc bạn uống nước mỗi ngày",
        "image_urls": [],
        "document_text": "Bảo hành 24 tháng 1 đổi 1, tặng kèm ống hút inox.",
    }
    interject = "Với chính sách bảo hành 24 tháng như tài liệu, mọi người có đổi ý mua không?"

    state = init_focus_group_state(
        campaign=campaign,
        personas=personas,
        rounds=1,
        interject_question=interject,
    )
    final_state = focus_group_graph.invoke(state)

    for msg in final_state["messages"]:
        print(
            f"[Vòng {msg['round_number']}] [{msg['persona_name']}]: {msg['content']} "
            f"| Decision: {msg['decision']} | Emotion: {msg.get('emotion')}"
        )

    assert len(final_state["messages"]) == 2
    assert final_state.get("interject_question") is None, "interject_question phải được reset sau vòng đó"
    print(f"Tổng token: {final_state['token_used']}")
    print("PASS: Focus Group tham chiếu tài liệu & câu hỏi chen ngang thành công!")


def main() -> None:
    test_mock_retry_and_fallback()
    test_real_document_and_interject()


if __name__ == "__main__":
    main()
