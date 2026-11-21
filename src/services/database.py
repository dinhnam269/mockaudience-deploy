"""Dùng chung SQLAlchemy engine cho các API MockAudience."""

from functools import lru_cache

from sqlalchemy import create_engine
from sqlalchemy.engine import Engine, make_url
from sqlalchemy.exc import ArgumentError


@lru_cache(maxsize=1)
def get_postgres_engine(database_url: str) -> Engine:
    """Khởi tạo pool khi API cần DB để app vẫn khởi động độc lập."""
    url = make_url(database_url)
    if url.get_backend_name() != "postgresql":
        raise ArgumentError("MockAudience yêu cầu DATABASE_URL trỏ tới PostgreSQL.")
    if url.drivername == "postgresql":
        # URL mẫu không chỉ định driver. Dùng psycopg2-binary có sẵn trong requirements.
        url = url.set(drivername="postgresql+psycopg2")
    return create_engine(url, pool_pre_ping=True, hide_parameters=True, connect_args={"connect_timeout": 5})
