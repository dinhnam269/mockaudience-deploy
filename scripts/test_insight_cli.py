"""CLI test cho src/agents/insight_extractor.py (hậu kiểm citation + chạy LLM thật)."""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from src.agents.insight_extractor import extract_insights, validate_citations  # noqa: E402
from src.models.schemas import ReportExtracted, ReportPoint  # noqa: E402

SAMPLE_MESSAGES: list[dict] = [
    # Vòng 1
    {
        "id": 101,
        "round_number": 1,
        "persona_id": 1,
        "persona_name": "Đặng Quang Khánh",
        "content": "Bình nhìn sáng sủa, nắp có màn hình LED báo nhiệt độ cũng lạ mắt đó, nhưng 450.000đ với mình hơi cao.",
        "decision": None,
    },
    {
        "id": 102,
        "round_number": 1,
        "persona_id": 2,
        "persona_name": "Nguyễn Văn Thịnh",
        "content": "Inox 304 dày dặn, cầm chắc tay. Mình bán tạp hóa nên thấy mẫu này dễ trưng bày, chỉ ngại khách vùng quê chê đắt.",
        "decision": None,
    },
    {
        "id": 103,
        "round_number": 1,
        "persona_id": 3,
        "persona_name": "Mai Lan",
        "content": "Mình thích kiểu tối giản này, mang lên văn phòng rất gọn. Tính năng nhắc uống nước đúng thứ mình hay quên.",
        "decision": None,
    },
    # Vòng 2
    {
        "id": 104,
        "round_number": 2,
        "persona_id": 1,
        "persona_name": "Đặng Quang Khánh",
        "content": "Nghe Lan nói cũng hợp lý với dân văn phòng, nhưng mình làm ca đêm hay va quẹt, sợ nắp LED dính nước mau hư.",
        "decision": None,
    },
    {
        "id": 105,
        "round_number": 2,
        "persona_id": 2,
        "persona_name": "Nguyễn Văn Thịnh",
        "content": "Đúng như anh Khánh lo, đồ điện tử gắn trên nắp bình rửa nhiều dễ hỏng pin. Giá mà có bảo hành 1 đổi 1 thì yên tâm hơn.",
        "decision": None,
    },
    {
        "id": 106,
        "round_number": 2,
        "persona_id": 3,
        "persona_name": "Mai Lan",
        "content": "Nếu rửa cẩn thận phần nắp thì chắc ổn thôi. Với lại 450k cho bình inox 304 giữ nhiệt 24h là ngang tầm bình ngoại rồi.",
        "decision": None,
    },
    # Vòng 3 (chốt quyết định)
    {
        "id": 107,
        "round_number": 3,
        "persona_id": 1,
        "persona_name": "Đặng Quang Khánh",
        "content": "Thôi mình không mua đâu, 450.000đ hơi quá sức mà mình hay làm việc nặng, sợ rơi vỡ hỏng màn hình LED.",
        "decision": "not_buy",
    },
    {
        "id": 108,
        "round_number": 3,
        "persona_id": 2,
        "persona_name": "Nguyễn Văn Thịnh",
        "content": "Mình sẽ cân nhắc thêm, đợi xem chính sách bảo hành nắp LED và có chương trình giảm giá dịp lễ không rồi mới lấy.",
        "decision": "consider",
    },
    {
        "id": 109,
        "round_number": 3,
        "persona_id": 3,
        "persona_name": "Mai Lan",
        "content": "Mình chốt mua một chiếc để bàn làm việc vì thiết kế đẹp, chất liệu inox 304 an toàn và có nhắc uống nước rất tiện.",
        "decision": "buy",
    },
]


def test_citation_validation() -> None:
    fake_report = ReportExtracted(
        overall_sentiment="neutral",
        pros=[
            ReportPoint(point="Màn hình LED báo nhiệt độ lạ mắt", citations=[101]),
            ReportPoint(point="Nhận định bịa đặt từ ID không tồn tại", citations=[9999]),
        ],
        cons=[
            ReportPoint(point="Giá 450.000đ hơi cao", citations=[101, 107]),
        ],
    )
    valid_ids = {str(m["id"]) for m in SAMPLE_MESSAGES}
    cleaned = validate_citations(fake_report, valid_ids)

    print("=== TEST 1: HẬU KIỂM CITATION ===")
    print(f"Số pros trước lọc: {len(fake_report.pros)} -> sau lọc: {len(cleaned.pros)}")
    assert len(cleaned.pros) == 1, "Nhận định chứa citations=[9999] phải bị loại bỏ"
    assert cleaned.pros[0].citations == [101]
    print("PASS: Đã loại bỏ nhận định có citation ảo [9999].\n")


def test_real_llm_extraction() -> None:
    print("=== TEST 2: CHẠY EXTRACT_INSIGHTS VỚI LLM THẬT ===")
    result = extract_insights(SAMPLE_MESSAGES)
    print(json.dumps(result, ensure_ascii=False, indent=2))

    valid_ids = {str(m["id"]) for m in SAMPLE_MESSAGES}
    for group_name in ("pros", "cons"):
        for item in result[group_name]:
            assert item["citations"], f"{group_name} có item rỗng citation: {item}"
            for cid in item["citations"]:
                assert str(cid) in valid_ids, f"Phát hiện citation ngoài tập {{101..109}}: {cid}"

    assert result["purchase_intent_rate"] == 33.3
    assert result["decision_breakdown"] == {"buy": 1, "consider": 1, "not_buy": 1}
    print("\nPASS: Toàn bộ citation hợp lệ trong {101..109} và metrics chính xác!")


def main() -> None:
    test_citation_validation()
    test_real_llm_extraction()


if __name__ == "__main__":
    main()
