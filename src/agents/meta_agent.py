import json
import os
from pathlib import Path
from dotenv import load_dotenv
from langchain_openai import ChatOpenAI

from src.agents.focus_group_guardrails import check_input_quality, check_input_safety
from src.agents.llm_reliability import (
    get_fallback_model_name,
    get_langfuse_callbacks,
    invoke_with_retry_and_fallback,
)
from src.models.schemas import PersonaCreate

load_dotenv()

# 1. Khởi tạo model gpt-4o-mini (primary) và model dự phòng (fallback)
llm = ChatOpenAI(
    model=os.getenv("MODEL_CLASSIFY", "gpt-4o-mini"),
    temperature=0.7,
)
structured_llm = llm.with_structured_output(PersonaCreate)

fallback_llm = ChatOpenAI(
    model=get_fallback_model_name(),
    temperature=0.7,
)
fallback_structured_llm = fallback_llm.with_structured_output(PersonaCreate)

# 2. Đọc 2 mẫu từ AI-01 làm ví dụ (few-shot) cho AI hiểu bối cảnh Việt Nam
SAMPLES_PATH = Path("data/nemotron_samples.json")


def _load_few_shot_text(limit: int = 2) -> str:
    if not SAMPLES_PATH.exists():
        return ""
    with open(SAMPLES_PATH, "r", encoding="utf-8") as f:
        rows = json.load(f)[:limit]
    examples = []
    for i, r in enumerate(rows, 1):
        examples.append(
            f"Mẫu {i}: {r.get('sex')}, {r.get('age')} tuổi, {r.get('occupation')}, "
            f"{r.get('zone')} ({r.get('region')}). Tiểu sử: {r.get('persona')}"
        )
    return "\n".join(examples)


SYSTEM_PROMPT = """Bạn là chuyên gia nghiên cứu thị trường tại Việt Nam.
Nhiệm vụ của bạn là tạo hồ sơ khách hàng ảo (Persona) thật đời thường, sát thực tế để tham gia thảo luận sản phẩm.

Quy tắc bắt buộc:
1. Đặt tên tiếng Việt tự nhiên, không dùng tên sáo rỗng (như Nguyễn Văn A).
2. `pain_points` phải có ít nhất 2 nỗi đau/rào cản mua hàng cụ thể (để nhân vật biết soi lỗi và phản biện sản phẩm, không khen xã giao).
3. `speaking_style` phải mang nét đời thường theo độ tuổi, nghề nghiệp và vùng miền.
4. `system_prompt` viết ở ngôi thứ 2 ("Bạn là..."), dặn rõ nhân vật luôn giữ đúng vai, trả lời ngắn gọn 2-4 câu, tuyệt đối không nói giọng văn mẫu hay xưng là trợ lý AI.
5. `status` luôn để là "draft".

Tham khảo phong cách hồ sơ người Việt thực tế dưới đây:
{few_shot}
"""


def generate_persona(description: str) -> PersonaCreate:
    """Nhận mô tả ngắn từ Marketer và sinh ra Persona hoàn chỉnh."""
    is_safe, reason = check_input_safety(description, "description")
    if not is_safe:
        raise ValueError(reason)
    is_quality_ok, quality_reason = check_input_quality(description, "persona")
    if not is_quality_ok:
        raise ValueError(quality_reason)
    prompt = SYSTEM_PROMPT.format(few_shot=_load_few_shot_text())
    messages = [
        {"role": "system", "content": prompt},
        {"role": "user", "content": f"Hãy tạo Persona từ mô tả sau:\n{description}"},
    ]
    callbacks = get_langfuse_callbacks()
    config = {"callbacks": callbacks} if callbacks else None
    result = invoke_with_retry_and_fallback(
        lambda: structured_llm.invoke(messages, config=config),
        lambda: fallback_structured_llm.invoke(messages, config=config),
    )
    result.source_uuid = None  # Tự tạo nên không gắn uuid của Nemotron
    result.status = "draft"
    return result


def enrich_nemotron_row(row: dict) -> PersonaCreate:
    """Chuyển 1 bản ghi thô từ Nemotron thành PersonaCreate đầy đủ."""
    raw_info = json.dumps(row, ensure_ascii=False)
    prompt = SYSTEM_PROMPT.format(few_shot="")
    messages = [
        {"role": "system", "content": prompt},
        {
            "role": "user",
            "content": (
                "Dựa vào hồ sơ nhân khẩu học Việt Nam dưới đây, hãy giữ nguyên các thông tin gốc "
                "(sex, age, occupation, zone, region) và suy luận bổ sung name, background, "
                "income_level, pain_points (>=2 ý), buying_triggers, speaking_style, system_prompt:\n"
                f"{raw_info}"
            ),
        },
    ]
    callbacks = get_langfuse_callbacks()
    config = {"callbacks": callbacks} if callbacks else None
    result = invoke_with_retry_and_fallback(
        lambda: structured_llm.invoke(messages, config=config),
        lambda: fallback_structured_llm.invoke(messages, config=config),
    )
    result.source_uuid = row.get("uuid")
    result.status = "published"  # Mẫu seed sẵn cho thư viện
    return result


if __name__ == "__main__":
    # Test nhanh ngay trên terminal
    test_desc = "Nữ nhân viên văn phòng 28 tuổi ở Hà Nội, thích uống trà sữa nhưng sợ béo và ngại đồ quá ngọt"
    persona = generate_persona(test_desc)
    print(persona.model_dump_json(indent=2))