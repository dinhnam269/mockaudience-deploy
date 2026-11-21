"""Seed hai user demo của BE-01 bằng python -m scripts.seed."""

from sqlalchemy import bindparam, create_engine, text
from sqlalchemy.engine import make_url

from src.config import get_settings
from src.models.schemas import UserBase

# Dùng lại hợp đồng Pydantic để kiểm tra role và kiểu dữ liệu trước khi ghi DB.
DEMO_USERS = (
    UserBase(email="marketer@example.test", role="marketer", token_quota=100_000, tokens_consumed=0),
    UserBase(email="admin@example.test", role="admin", token_quota=100_000, tokens_consumed=0),
)


def main() -> None:
    """Tạo các user còn thiếu và in kết quả sau khi commit thành công."""
    settings = get_settings()
    url = make_url(settings.database_url)
    if (
        settings.app_env != "development"
        or url.get_backend_name() != "postgresql"
        or url.host not in {"127.0.0.1", "localhost", "::1"}
        or url.database != "mockaudience_dev"
    ):
        raise SystemExit("Seed chỉ chạy trên PostgreSQL local mockaudience_dev ở chế độ development.")

    # Tham số hóa câu lệnh. Nếu đã có email, giữ nguyên quota và token đã dùng.
    insert_users = text("""
        INSERT INTO public.users (email, role, token_quota, tokens_consumed)
        VALUES (:email, :role, :token_quota, :tokens_consumed)
        ON CONFLICT (email) DO NOTHING
    """)
    expected_roles = {user.email: user.role for user in DEMO_USERS}
    find_demo_users = text("""
        SELECT id, email, role FROM public.users WHERE email IN :emails ORDER BY id
    """).bindparams(bindparam("emails", expanding=True))

    engine = create_engine(url)
    try:
        with engine.begin() as connection:
            connection.execute(insert_users, [user.model_dump() for user in DEMO_USERS])
            rows = connection.execute(find_demo_users, {"emails": list(expected_roles)}).all()
            # Nếu email demo đã được dùng cho role khác, rollback lần seed này.
            if {row.email: row.role for row in rows} != expected_roles:
                raise RuntimeError("Email demo đã tồn tại với vai trò khác.")
    finally:
        engine.dispose()

    for row in rows:
        print(f"id={row.id} email={row.email} role={row.role}")


if __name__ == "__main__":
    main()
