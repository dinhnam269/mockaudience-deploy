"""Persist Persona profiles on the PostgreSQL table created by BE-01."""

from pathlib import Path

from pydantic import TypeAdapter
from sqlalchemy import text
from sqlalchemy.engine import Engine

from src.config import get_settings
from src.models.schemas import PersonaCreate, PersonaRead
from src.services.database import get_postgres_engine

# Chỉ ghép tên cột cố định từ migration; mọi giá trị đều đi qua tham số SQL.
_COLUMNS = (
    "source_uuid",
    "name",
    "sex",
    "age",
    "occupation",
    "zone",
    "region",
    "background",
    "income_level",
    "pain_points",
    "buying_triggers",
    "speaking_style",
    "system_prompt",
    "status",
    "industry_tags",
    "source",
)
_COLUMN_LIST = ", ".join(_COLUMNS)
_PARAMETERS = ", ".join(f":{column}" for column in _COLUMNS)
_INSERT = f"INSERT INTO public.personas ({_COLUMN_LIST}) VALUES ({_PARAMETERS})"
_INSERT_DRAFT = text(f"{_INSERT} RETURNING id, {_COLUMN_LIST}")
_INSERT_SEED = text(
    f"{_INSERT} ON CONFLICT (source_uuid) DO UPDATE "
    "SET industry_tags = EXCLUDED.industry_tags, source = EXCLUDED.source "
    "RETURNING (xmax = 0) AS is_new"
)
_LIST = text(f"SELECT id, {_COLUMN_LIST} FROM public.personas ORDER BY id")


def save_draft(persona: PersonaCreate) -> PersonaRead:
    """Lưu bản nháp sau khi người dùng chỉnh sửa và trả về ID từ PostgreSQL."""
    values = persona.model_dump()
    # Luồng lưu của Marketer luôn tạo nháp và giữ source_uuid riêng cho mẫu Nemotron.
    values.update(status="draft", source_uuid=None, source=None)

    with get_postgres_engine(get_settings().database_url).begin() as connection:
        row = connection.execute(_INSERT_DRAFT, values).mappings().one()
        return PersonaRead.model_validate(dict(row))


def list_personas() -> list[PersonaRead]:
    """Đọc các mẫu và bản nháp đã lưu theo hợp đồng demo G2."""
    with get_postgres_engine(get_settings().database_url).connect() as connection:
        rows = connection.execute(_LIST).mappings()
        return [PersonaRead.model_validate(dict(row)) for row in rows]


def import_seed_personas(engine: Engine, path: Path) -> tuple[int, int]:
    """Validate file seed, rồi trả số Persona trong file và số bản ghi mới."""
    personas = TypeAdapter(list[PersonaCreate]).validate_json(path.read_bytes())
    if not personas or any(
        persona.status != "published" or not (persona.source_uuid or "").strip() for persona in personas
    ):
        raise ValueError("File seed phải chứa Persona published có source_uuid.")

    # Một transaction cho cả file. UNIQUE(source_uuid) giữ lần chạy lặp idempotent.
    inserted = 0
    with engine.begin() as connection:
        for persona in personas:
            row = connection.execute(_INSERT_SEED, persona.model_dump()).mappings().one_or_none()
            if row is not None and bool(row["is_new"]):
                inserted += 1
    return len(personas), inserted
