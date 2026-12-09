import sqlite3
from contextlib import asynccontextmanager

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
from src.services.database import get_postgres_engine
from src.services.session_runner import run_session


def _check_db_connection() -> bool:
    """Kiểm tra kết nối Database bằng SELECT 1 cho /health và /ready."""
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
    except Exception:
        return False


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    print(f"Starting {settings.app_name} in {settings.app_env} mode")
    yield
    if settings.database_url.startswith("postgresql"):
        try:
            get_postgres_engine(settings.database_url).dispose()
        except Exception:
            pass
    print("Shutting down...")


app = FastAPI(
    title="AI20K Agent",
    description="AI Agent built with LangGraph",
    version="1.0.0",
    lifespan=lifespan,
)

settings = get_settings()
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins.split(","),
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
        return JSONResponse(
            status_code=503,
            content={"status": "not_ready", "database": "unavailable"},
        )
    return {"status": "ready", "database": "ok"}
