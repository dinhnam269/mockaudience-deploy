"""Tải và lấy mẫu phân tầng 100 Persona thật từ nvidia/Nemotron-Personas-Vietnam vào data/seed_personas.json."""

from __future__ import annotations

import json
import re
from collections import Counter, defaultdict
from pathlib import Path

import httpx

from src.models.schemas import PersonaCreate

HF_ROWS_URL = "https://datasets-server.huggingface.co/rows"
DATASET_ID = "nvidia/Nemotron-Personas-Vietnam"
SOURCE_LABEL = "nvidia/Nemotron-Personas-Vietnam"
LOCAL_SAMPLES_PATH = Path("data/nemotron_samples.json")
SEED_OUTPUT_PATH = Path("data/seed_personas.json")
TARGET_COUNT = 100

# Các offset rải đều trên tập train của Nemotron-Personas-Vietnam để tăng độ đa dạng vùng miền & nghề nghiệp.
FETCH_OFFSETS = [0, 120, 300, 600, 1000, 1500]
FETCH_PAGE_SIZE = 100

MALE_FIRST_NAMES = [
    "Nguyễn Minh Tuấn", "Trần Quốc Bảo", "Lê Hoàng Nam", "Phạm Đức Anh", "Huỳnh Thanh Hải",
    "Võ Văn Hùng", "Đặng Quang Huy", "Bùi Tiến Dũng", "Đỗ Mạnh Cường", "Ngô Gia Khánh",
    "Dương Tuấn Kiệt", "Lý Minh Khôi", "Trương Công Thành", "Phan Hữu Phước", "Vũ Đình Long",
    "Hồ Văn Thắng", "Nguyễn Xuân Bắc", "Trần Hữu Nghĩa", "Lê Văn Sơn", "Phạm Trọng Tín",
    "Đinh Văn Tài", "Mai Quốc Trung", "Lâm Nhật Minh", "Tạ Quang Vinh", "Châu Văn Bình",
]
FEMALE_FIRST_NAMES = [
    "Nguyễn Thị Hương", "Trần Ngọc Mai", "Lê Thảo Vy", "Phạm Minh Anh", "Huỳnh Lan Phương",
    "Võ Thị Ngọc Ánh", "Đặng Thu Hà", "Bùi Khánh Linh", "Đỗ Thanh Trúc", "Ngô Bảo Ngọc",
    "Dương Mỹ Duyên", "Lý Hồng Nhung", "Trương Kim Ngân", "Phan Thùy Trang", "Vũ Thị Thanh Tâm",
    "Hồ Ngọc Bích", "Nguyễn Phương Thảo", "Trần Diệu Hiền", "Lê Quỳnh Chi", "Phạm Thu Uyên",
    "Đinh Thị Thu Thủy", "Mai Yến Nhi", "Lâm Ngọc Hân", "Tạ Bảo Trân", "Châu Thị Lan",
]

NAME_PREFIX_RE = re.compile(
    r"(?:Anh|Chị|Cô|Chú|Bác|Em|Ông|Bà)\s+([A-ZÀ-Ỹ][a-zà-ỹ]+(?:\s+[A-ZÀ-Ỹ][a-zà-ỹ]+){1,3})"
)


def fetch_nemotron_pool() -> list[dict]:
    """Tải pool hồ sơ thật từ HuggingFace Datasets Server và gộp thêm mẫu cục bộ sẵn có."""
    pool: list[dict] = []
    seen_uuids: set[str] = set()

    if LOCAL_SAMPLES_PATH.exists():
        for row in json.loads(LOCAL_SAMPLES_PATH.read_text(encoding="utf-8")):
            uid = str(row.get("uuid") or "").strip()
            if uid and uid not in seen_uuids:
                seen_uuids.add(uid)
                pool.append(row)

    with httpx.Client(timeout=25.0) as client:
        for offset in FETCH_OFFSETS:
            resp = client.get(
                HF_ROWS_URL,
                params={
                    "dataset": DATASET_ID,
                    "config": "default",
                    "split": "train",
                    "offset": offset,
                    "length": FETCH_PAGE_SIZE,
                },
            )
            resp.raise_for_status()
            for item in resp.json().get("rows", []):
                row = item.get("row", {})
                uid = str(row.get("uuid") or "").strip()
                if uid and uid not in seen_uuids:
                    seen_uuids.add(uid)
                    pool.append(row)
    return pool


def _age_bucket(age: int) -> str:
    if age < 25:
        return "18-24"
    if age < 35:
        return "25-34"
    if age < 50:
        return "35-49"
    return "50+"


def stratified_sample(pool: list[dict], target: int = TARGET_COUNT) -> list[dict]:
    """Lấy mẫu phân tầng theo (giới tính, nhóm tuổi, khu vực, vùng miền) và hạn chế trùng nghề nghiệp."""
    valid_rows: list[dict] = []
    for row in pool:
        try:
            age = int(row.get("age", 0))
        except (TypeError, ValueError):
            continue
        sex = str(row.get("sex") or "").strip()
        zone = str(row.get("zone") or "").strip()
        if sex not in ("Nam", "Nữ") or zone not in ("Đô Thị", "Nông Thôn") or not (10 <= age <= 100):
            continue
        if not str(row.get("occupation") or "").strip() or not str(row.get("persona") or "").strip():
            continue
        valid_rows.append(row)

    strata: dict[tuple[str, str, str], list[dict]] = defaultdict(list)
    for row in valid_rows:
        key = (str(row["sex"]), _age_bucket(int(row["age"])), str(row["zone"]))
        strata[key].append(row)

    selected: list[dict] = []
    selected_uuids: set[str] = set()
    occ_counts: Counter[str] = Counter()
    region_counts: Counter[str] = Counter()

    strata_keys = sorted(strata.keys())

    # Round-robin qua từng tầng, ưu tiên nghề ít xuất hiện và vùng miền cân bằng.
    while len(selected) < target:
        progressed = False
        for key in strata_keys:
            bucket = strata[key]
            candidates = sorted(
                (r for r in bucket if str(r["uuid"]) not in selected_uuids),
                key=lambda r: (
                    occ_counts[str(r["occupation"]).lower()],
                    region_counts[str(r.get("region") or "")],
                ),
            )
            if not candidates:
                continue
            chosen = candidates[0]
            occ_key = str(chosen["occupation"]).lower()
            if occ_counts[occ_key] >= 3 and len(selected) < target - 10:
                for alt in candidates[1:]:
                    if occ_counts[str(alt["occupation"]).lower()] < 3:
                        chosen = alt
                        occ_key = str(alt["occupation"]).lower()
                        break
            selected.append(chosen)
            selected_uuids.add(str(chosen["uuid"]))
            occ_counts[occ_key] += 1
            region_counts[str(chosen.get("region") or "")] += 1
            progressed = True
            if len(selected) >= target:
                break
        if not progressed:
            break

    return selected[:target]


def _extract_name(row: dict, idx: int) -> str:
    persona_text = str(row.get("persona") or "")
    match = NAME_PREFIX_RE.search(persona_text)
    if match:
        candidate = match.group(1).strip()
        if len(candidate.split()) >= 2 and candidate.lower() not in {"ấy ấy", "này nọ"}:
            return candidate
    sex = str(row.get("sex") or "Nam")
    pool = MALE_FIRST_NAMES if sex == "Nam" else FEMALE_FIRST_NAMES
    return pool[idx % len(pool)]


def _infer_income_level(row: dict) -> str:
    occ = str(row.get("occupation") or "").lower()
    edu = str(row.get("education_level") or "").lower()
    zone = str(row.get("zone") or "")
    if any(k in occ for k in ("giám đốc", "quản lý", "kỹ sư", "bác sĩ", "lập trình", "chủ doanh nghiệp")):
        return "Trung bình khá" if zone == "Đô Thị" else "Trung bình"
    if any(k in occ for k in ("sinh viên", "học sinh", "thực tập", "phụ hồ", "công nhân", "nông dân")):
        return "Thấp - Trung bình"
    if "đại học" in edu or "thạc sĩ" in edu:
        return "Trung bình khá" if zone == "Đô Thị" else "Trung bình"
    return "Trung bình"


def _assign_industry_tags(row: dict, idx: int) -> list[str]:
    sex = str(row.get("sex") or "")
    age = int(row["age"])
    occ = str(row.get("occupation") or "").lower()
    marital = str(row.get("marital_status") or "").lower()
    hay = " ".join(
        str(row.get(k) or "")
        for k in ("occupation", "persona", "culinary_persona", "hobbies_and_interests", "skills_and_expertise")
    ).lower()

    tags: list[str] = []
    if any(k in hay for k in ("trà", "cà phê", "ẩm thực", "nấu ăn", "bếp", "ăn uống", "nhà hàng", "tạp hóa", "thực phẩm")):
        tags.append("F&B")
    if (sex == "Nữ" and 18 <= age <= 45) or any(k in hay for k in ("làm đẹp", "chăm sóc da", "mỹ phẩm", "thời trang", "spa")):
        tags.append("Mỹ phẩm")
    if age <= 38 or any(k in hay for k in ("công nghệ", "máy tính", "điện thoại", "it", "phần mềm", "kỹ sư", "game", "esports", "trực tuyến")):
        tags.append("Công nghệ")
    if (24 <= age <= 45 and ("kết hôn" in marital or "gia đình" in hay or "con" in hay)) or any(
        k in occ for k in ("giáo viên", "nội trợ", "điều dưỡng", "mầm non")
    ):
        tags.append("Mẹ & Bé")

    if not tags:
        tags.append("Tiêu dùng")
    elif len(tags) == 1 and idx % 3 == 0:
        tags.append("Tiêu dùng")

    if "Tiêu dùng" not in tags and idx % 4 == 0:
        tags.append("Tiêu dùng")
    return tags


def map_nemotron_to_persona(row: dict, idx: int) -> PersonaCreate:
    """Chuyển 1 bản ghi gốc từ nvidia/Nemotron-Personas-Vietnam thành PersonaCreate hợp lệ."""
    name = _extract_name(row, idx)
    sex = str(row["sex"]).strip()
    age = int(row["age"])
    occupation = str(row["occupation"]).strip()
    zone = str(row["zone"]).strip()
    region = str(row.get("region") or "Việt Nam").strip()
    income_level = _infer_income_level(row)

    bg_parts = [str(row.get("persona") or "").strip()]
    if prof := str(row.get("professional_persona") or "").strip():
        bg_parts.append(prof)
    background = " ".join(p for p in bg_parts if p)[:700]

    pain_points = [
        f"Cân nhắc kỹ chi phí và giá trị thực tế với mức thu nhập {income_level.lower()} ở khu vực {zone.lower()} ({region}).",
        f"Lo ngại sản phẩm quảng cáo quá đà, thiếu thông số hoặc đánh giá kiểm chứng phù hợp cho công việc {occupation.lower()}.",
    ]
    if age >= 40:
        pain_points.append("Ngại sản phẩm phức tạp, khó sử dụng hoặc chế độ bảo hành/hậu mãi không rõ ràng.")
    else:
        pain_points.append("Dễ so sánh nhanh giá bán và ưu đãi với các lựa chọn phổ biến khác trên thị trường.")

    triggers = [
        "Giá bán hợp lý, minh bạch và có ưu đãi dùng thử rõ ràng.",
        "Thông số/nguồn gốc rõ ràng và nhận được đánh giá tốt từ người dùng thực tế.",
    ]
    if zone == "Đô Thị":
        triggers.append("Tiện lợi, tiết kiệm thời gian cho nhịp sống đô thị bận rộn.")
    else:
        triggers.append("Bền bỉ, dễ mua hoặc giao hàng thuận tiện về địa phương.")

    speaking_style = (
        f"Thực tế, thẳng thắn theo góc nhìn của {occupation.lower()} {age} tuổi ở {region}; "
        f"hay đặt câu hỏi về giá trị sử dụng và so sánh chi phí."
    )
    system_prompt = (
        f"Bạn là {name}, {age} tuổi, giới tính {sex}, nghề nghiệp {occupation}, sống tại khu vực {zone} ({region}). "
        f"Thu nhập: {income_level}. Hãy phản hồi ngắn gọn 2-4 câu đúng với tính cách và hoàn cảnh của bạn, "
        f"chỉ ra cả điểm hợp lý lẫn điểm còn băn khoăn, tuyệt đối không nói giọng văn mẫu hay xưng là trợ lý AI."
    )

    return PersonaCreate(
        source_uuid=str(row["uuid"]).strip(),
        name=name,
        sex=sex,  # type: ignore[arg-type]
        age=age,
        occupation=occupation,
        zone=zone,  # type: ignore[arg-type]
        region=region,
        background=background,
        income_level=income_level,
        pain_points=pain_points,
        buying_triggers=triggers,
        speaking_style=speaking_style,
        system_prompt=system_prompt,
        status="published",
        industry_tags=_assign_industry_tags(row, idx),
        source=SOURCE_LABEL,
    )


def main() -> None:
    existing_by_uuid: dict[str, dict] = {}
    if SEED_OUTPUT_PATH.exists():
        for item in json.loads(SEED_OUTPUT_PATH.read_text(encoding="utf-8")):
            uid = str(item.get("source_uuid") or "").strip()
            if uid:
                existing_by_uuid[uid] = item

    print("Đang tải dữ liệu từ nvidia/Nemotron-Personas-Vietnam...")
    pool = fetch_nemotron_pool()
    print(f"Đã tải pool {len(pool)} hồ sơ hợp lệ từ Nemotron.")

    sampled = stratified_sample(pool, TARGET_COUNT)
    personas: list[dict] = []
    for idx, row in enumerate(sampled):
        uid = str(row["uuid"]).strip()
        mapped = map_nemotron_to_persona(row, idx)
        if uid in existing_by_uuid:
            prev = dict(existing_by_uuid[uid])
            prev["industry_tags"] = mapped.industry_tags
            prev["source"] = SOURCE_LABEL
            validated = PersonaCreate.model_validate(prev)
        else:
            validated = mapped
        personas.append(validated.model_dump())

    SEED_OUTPUT_PATH.parent.mkdir(exist_ok=True)
    SEED_OUTPUT_PATH.write_text(json.dumps(personas, ensure_ascii=False, indent=2), encoding="utf-8")

    tag_counts = Counter(tag for p in personas for tag in p.get("industry_tags", []))
    sex_counts = Counter(p["sex"] for p in personas)
    zone_counts = Counter(p["zone"] for p in personas)
    print(f"Xong! Đã lưu {len(personas)} Persona phân tầng vào {SEED_OUTPUT_PATH}.")
    print("Phân bổ giới tính:", dict(sex_counts))
    print("Phân bổ khu vực:", dict(zone_counts))
    print("Phân bổ tag ngành:", dict(tag_counts))


if __name__ == "__main__":
    main()
