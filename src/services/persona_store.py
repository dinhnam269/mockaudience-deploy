"""Persist Persona profiles on the PostgreSQL table created by BE-01."""

from functools import lru_cache
from pathlib import Path

from pydantic import TypeAdapter
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine, make_url
from sqlalchemy.exc import ArgumentError

from src.config import get_settings
from src.models.schemas import PersonaCreate, PersonaRead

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
)
_COLUMN_LIST = ", ".join(_COLUMNS)
_PARAMETERS = ", ".join(f":{column}" for column in _COLUMNS)
_INSERT = f"INSERT INTO public.personas ({_COLUMN_LIST}) VALUES ({_PARAMETERS})"
_INSERT_DRAFT = text(f"{_INSERT} RETURNING id, {_COLUMN_LIST}")
_INSERT_SEED = text(f"{_INSERT} ON CONFLICT (source_uuid) DO NOTHING RETURNING id")
_LIST = text(f"SELECT id, {_COLUMN_LIST} FROM public.personas ORDER BY id")


@lru_cache(maxsize=1)
def _get_engine(database_url: str) -> Engine:
    """Khởi tạo pool khi có request cần DB để app vẫn khởi động độc lập."""
    url = make_url(database_url)
    if url.get_backend_name() != "postgresql":
        raise ArgumentError("Persona yêu cầu DATABASE_URL trỏ tới PostgreSQL.")
    return create_engine(url, pool_pre_ping=True, hide_parameters=True, connect_args={"connect_timeout": 5})


def save_draft(persona: PersonaCreate) -> PersonaRead:
    """Lưu bản nháp sau khi người dùng chỉnh sửa và trả về ID từ PostgreSQL."""
    values = persona.model_dump()
    # Luồng lưu của Marketer luôn tạo nháp và giữ source_uuid riêng cho mẫu Nemotron.
    values.update(status="draft", source_uuid=None)

    with _get_engine(get_settings().database_url).begin() as connection:
        row = connection.execute(_INSERT_DRAFT, values).mappings().one()
        return PersonaRead.model_validate(dict(row))


def list_personas() -> list[PersonaRead]:
    """Đọc các mẫu và bản nháp đã lưu theo hợp đồng demo G2."""
    with _get_engine(get_settings().database_url).connect() as connection:
        rows = connection.execute(_LIST).mappings()
        return [PersonaRead.model_validate(dict(row)) for row in rows]


def import_seed_personas(engine: Engine, path: Path) -> tuple[int, int]:
    """Validate file seed, rồi trả số Persona trong file và số bản ghi mới."""
    personas = TypeAdapter(list[PersonaCreate]).validate_json(path.read_bytes())
    if not personas or any(
        persona.status != "published" or not (persona.source_uuid or "").strip() for persona in personas
    ):
        raise ValueError("File seed phải chứa Persona published có source_uuid.")

    # Một transaction cho cả file. UNIQUE(source_uuid) giữ lần chạy lặp an toàn.
    inserted = 0
    with engine.begin() as connection:
        for persona in personas:
            if connection.execute(_INSERT_SEED, persona.model_dump()).scalar_one_or_none() is not None:
                inserted += 1
    return len(personas), inserted
