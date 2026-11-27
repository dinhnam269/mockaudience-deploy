"""Kết nối Alembic với PostgreSQL cấu hình trong src/config.py."""

from alembic import context
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.pool import NullPool

from src.config import get_settings

# Revision dùng kiểu dữ liệu PostgreSQL. Chặn việc vô tình dùng SQLite mặc định.
url = make_url(get_settings().database_url)
if url.get_backend_name() != "postgresql":
    raise ValueError("Đặt DATABASE_URL đến PostgreSQL trước khi chạy Alembic.")
if url.drivername == "postgresql":
    url = url.set(drivername="postgresql+psycopg2")

if context.is_offline_mode():
    # --sql chỉ xuất câu lệnh để review, không mở kết nối DB.
    context.configure(url=url, literal_binds=True, version_table_schema="public")
    with context.begin_transaction():
        context.run_migrations()
else:
    # Tác vụ CLI mở kết nối ngắn hạn, dùng transaction của Alembic.
    engine = create_engine(url, poolclass=NullPool)
    with engine.connect() as connection:
        context.configure(connection=connection, version_table_schema="public")
        with context.begin_transaction():
            context.run_migrations()
