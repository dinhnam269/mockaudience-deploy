"""Seed user demo hoặc Persona mẫu trên PostgreSQL local."""

import argparse
from pathlib import Path

from sqlalchemy import bindparam, create_engine, text
from sqlalchemy.engine import Engine, make_url

from src.config import get_settings
from src.models.schemas import UserBase
from src.services.auth_service import hash_password
from src.services.persona_store import import_seed_personas

# Dùng lại hợp đồng Pydantic để kiểm tra role và kiểu dữ liệu trước khi ghi DB.
DEMO_USERS = (
    UserBase(
        email="marketer@example.test",
        full_name="Marketer Demo",
        role="marketer",
        token_quota=100_000,
        tokens_consumed=0,
    ),
    UserBase(
        email="admin@example.test",
        full_name="Admin Demo",
        role="admin",
        token_quota=100_000,
        tokens_consumed=0,
    ),
)
DEMO_PASSWORD_PLAIN = "demo1234"
PERSONA_SEED = Path(__file__).resolve().parents[1] / "data" / "seed_personas.json"


def _seed_demo_users(engine: Engine) -> None:
    """Tạo các user còn thiếu và in kết quả sau khi commit thành công."""
    # Tham số hóa câu lệnh. Nếu đã có email, giữ nguyên quota và chỉ điền password_hash nếu đang trống.
    insert_users = text("""
        INSERT INTO public.users (email, full_name, password_hash, role, token_quota, tokens_consumed)
        VALUES (:email, :full_name, :password_hash, :role, :token_quota, :tokens_consumed)
        ON CONFLICT (email) DO UPDATE SET
            password_hash = COALESCE(public.users.password_hash, EXCLUDED.password_hash),
            full_name = CASE
                WHEN public.users.full_name = '' THEN EXCLUDED.full_name
                ELSE public.users.full_name
            END
    """)
    expected_roles = {user.email: user.role for user in DEMO_USERS}
    find_demo_users = text("""
        SELECT id, email, role FROM public.users WHERE email IN :emails ORDER BY id
    """).bindparams(bindparam("emails", expanding=True))

    payloads = [{**user.model_dump(), "password_hash": hash_password(DEMO_PASSWORD_PLAIN)} for user in DEMO_USERS]
    with engine.begin() as connection:
        connection.execute(insert_users, payloads)
        rows = connection.execute(find_demo_users, {"emails": list(expected_roles)}).all()
        # Nếu email demo đã được dùng cho role khác, rollback lần seed này.
        if {row.email: row.role for row in rows} != expected_roles:
            raise RuntimeError("Email demo đã tồn tại với vai trò khác.")

    for row in rows:
        print(f"id={row.id} email={row.email} role={row.role}")


def main() -> None:
    """Giữ lệnh mặc định của BE-01 và thêm tùy chọn chỉ import Persona."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--personas", action="store_true", help="Import Persona mẫu thay vì seed user demo.")
    args = parser.parse_args()

    settings = get_settings()
    url = make_url(settings.database_url)
    if (
        settings.app_env != "development"
        or url.get_backend_name() != "postgresql"
        or url.host not in {"127.0.0.1", "localhost", "::1"}
        or url.database != "mockaudience_dev"
    ):
        raise SystemExit("Seed chỉ chạy trên PostgreSQL local mockaudience_dev ở chế độ development.")

    if url.drivername == "postgresql":
        url = url.set(drivername="postgresql+psycopg2")
    engine = create_engine(url)
    try:
        if args.personas:
            total, inserted = import_seed_personas(engine, PERSONA_SEED)
            print(f"Persona: đọc {total}, thêm {inserted}, đã có {total - inserted}.")
        else:
            _seed_demo_users(engine)
    finally:
        engine.dispose()


if __name__ == "__main__":
    main()
