import json
import logging
import sqlite3
from contextlib import asynccontextmanager
from datetime import UTC, datetime

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from src.api import session_control
from src.api.admin import router as admin_router
from src.api.auth import router as auth_router
from src.api.batch import router as batch_router
from src.api.routes import router
from src.api.session_results import router as session_results_router
from src.config import get_settings
from src.services.auth_service import hash_password
from src.services.database import get_postgres_engine
from src.services.session_runner import run_session


class _JsonLogFormatter(logging.Formatter):
    """Định dạng log thành từng dòng JSON hợp lệ (không in secret/DSN)."""

    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "timestamp": datetime.now(UTC).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }
        return json.dumps(payload, ensure_ascii=False)


def _configure_logging(level_name: str) -> None:
    root_logger = logging.getLogger()
    root_logger.setLevel(getattr(logging, level_name.upper(), logging.INFO))
    handler = logging.StreamHandler()
    handler.setFormatter(_JsonLogFormatter())
    root_logger.handlers = [handler]


settings = get_settings()
_configure_logging(settings.log_level)
logger = logging.getLogger("ai20k.main")


def _check_db_connection() -> bool:
    """Kiểm tra kết nối Database bằng SELECT 1 cho /ready."""
    db_url = get_settings().database_url
    try:
        if db_url.startswith("postgresql"):
            engine = get_postgres_engine(db_url)
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            return True
        if db_url.startswith("sqlite"):
            with sqlite3.connect(":memory:") as conn:
                conn.execute("SELECT 1")
            return True
        return False
    except Exception:  # noqa: BLE001
        return False


def _ensure_demo_users() -> None:
    """Đảm bảo tài khoản demo Marketer & Admin luôn sẵn sàng khi khởi động Production."""
    if settings.app_env == "test" or not settings.database_url.startswith("postgresql"):
        return
    try:
        engine = get_postgres_engine(settings.database_url)
        demo_pw_hash = hash_password("demo1234")
        with engine.begin() as conn:
            conn.execute(
                text("""
                    INSERT INTO public.users (email, full_name, password_hash, role, token_quota, tokens_consumed)
                    VALUES
                        ('marketer@example.test', 'Marketer Demo', :pw, 'marketer', 100000, 0),
                        ('admin@example.test', 'Admin Demo', :pw, 'admin', 100000, 0)
                    ON CONFLICT (email) DO UPDATE SET
                        password_hash = COALESCE(public.users.password_hash, EXCLUDED.password_hash)
                """),
                {"pw": demo_pw_hash},
            )
    except Exception as exc:  # noqa: BLE001
        logger.warning("Skip seeding demo users on startup (%s)", type(exc).__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting %s in %s mode", settings.app_name, settings.app_env)
    _ensure_demo_users()
    yield
    if settings.database_url.startswith("postgresql") and get_postgres_engine.cache_info().currsize > 0:
        try:
            get_postgres_engine(settings.database_url).dispose()
        except Exception:  # noqa: BLE001
            pass
    logger.info("Shutting down gracefully...")


app = FastAPI(
    title="AI20K Agent",
    description="AI Agent built with LangGraph",
    version="1.0.0",
    lifespan=lifespan,
)

exact_origins, origin_regex = settings.parsed_cors_origins()
app.add_middleware(
    CORSMiddleware,
    allow_origins=exact_origins,
    allow_origin_regex=origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.state.run_session = run_session
app.include_router(auth_router, prefix="/api/v1")
app.include_router(admin_router, prefix="/api/v1")
# Đăng ký batch_router trước router để GET /sessions/compare không bị GET /sessions/{id} nuốt mất.
app.include_router(batch_router, prefix="/api/v1")
app.include_router(router, prefix="/api/v1")
app.include_router(session_control.router, prefix="/api/v1")
app.include_router(session_results_router, prefix="/api/v1")


@app.get("/health", tags=["System"], summary="Kiểm tra sức khỏe dịch vụ và kết nối Database")
async def health():
    """Kiểm tra Backend đang hoạt động và xác minh kết nối Database bằng truy vấn SELECT 1."""
    if not _check_db_connection():
        return JSONResponse(
            status_code=503,
            content={"status": "error", "env": settings.app_env, "database": "unavailable"},
        )
    return {"status": "ok", "env": settings.app_env, "database": "ok"}


@app.get("/ready", tags=["System"], summary="Kiểm tra mức độ sẵn sàng phục vụ (Readiness Probe)")
async def ready():
    """Kiểm tra PostgreSQL đã sẵn sàng nhận request từ người dùng (dùng cho Docker/Render probe)."""
    if not _check_db_connection():
        logger.warning("Readiness check failed: database unavailable")
        return JSONResponse(
            status_code=503,
            content={"status": "not_ready", "database": "unavailable"},
        )
    return {"status": "ready", "database": "ok"}
