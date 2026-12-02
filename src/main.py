import json
import logging
from contextlib import asynccontextmanager
from datetime import UTC, datetime

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from src.api import session_control
from src.api.auth import router as auth_router
from src.api.routes import router
from src.api.session_results import router as session_results_router
from src.config import get_settings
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


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting %s in %s mode", settings.app_name, settings.app_env)
    yield
    if get_postgres_engine.cache_info().currsize > 0:
        get_postgres_engine(settings.database_url).dispose()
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
app.include_router(router, prefix="/api/v1")
app.include_router(session_control.router, prefix="/api/v1")
app.include_router(session_results_router, prefix="/api/v1")


@app.get("/health")
async def health():
    """Liveness probe — luôn trả 200 khi tiến trình FastAPI đang chạy."""
    return {"status": "ok", "env": settings.app_env}


@app.get("/ready")
async def ready():
    """Readiness probe — kiểm tra kết nối PostgreSQL bằng SELECT 1."""
    try:
        engine = get_postgres_engine(settings.database_url)
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return {"status": "ready", "database": "ok"}
    except (SQLAlchemyError, Exception):  # noqa: BLE001
        logger.warning("Readiness check failed: database unavailable")
        return JSONResponse(
            status_code=503,
            content={"status": "not_ready", "database": "unavailable"},
        )
