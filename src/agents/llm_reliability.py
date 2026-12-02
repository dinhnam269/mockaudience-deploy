"""Reliability helpers — retry + fallback model + optional Langfuse callbacks."""

from __future__ import annotations

import logging
import os
import time
from collections.abc import Callable
from typing import Any, TypeVar

from dotenv import load_dotenv

load_dotenv()

logger = logging.getLogger(__name__)

T = TypeVar("T")

_BACKOFF_SECONDS: tuple[float, ...] = (0.5, 1.0, 2.0)


def get_fallback_model_name() -> str:
    """Lấy tên model dự phòng từ .env (MODEL_GENERATE, mặc định gpt-4o)."""
    return os.getenv("MODEL_GENERATE", "gpt-4o")


def get_langfuse_callbacks() -> list[Any]:
    """Trả về CallbackHandler của Langfuse nếu đã cấu hình đủ key, ngược lại trả []."""
    public_key = os.getenv("LANGFUSE_PUBLIC_KEY", "").strip()
    secret_key = os.getenv("LANGFUSE_SECRET_KEY", "").strip()
    if not public_key or not secret_key:
        return []

    try:
        from langfuse.langchain import CallbackHandler

        return [CallbackHandler()]
    except Exception:  # noqa: BLE001
        return []


def invoke_with_retry_and_fallback(
    fn_primary: Callable[[], T],
    fn_fallback: Callable[[], T],
    max_retries: int = 3,
) -> T:
    """Gọi fn_primary với retry + backoff (0.5s, 1s, 2s); nếu vẫn lỗi thì chuyển sang fn_fallback."""
    start_time = time.perf_counter()
    last_error: Exception | None = None
    attempts = max(1, max_retries)

    for attempt in range(attempts):
        try:
            result = fn_primary()
            latency_ms = round((time.perf_counter() - start_time) * 1000, 2)
            logger.info(
                "LLM call succeeded | model=primary | retries=%d | latency_ms=%.2f",
                attempt,
                latency_ms,
            )
            return result
        except Exception as exc:  # noqa: BLE001
            last_error = exc
            delay_sec = _BACKOFF_SECONDS[min(attempt, len(_BACKOFF_SECONDS) - 1)]
            logger.warning(
                "Primary LLM failed (attempt %d/%d): %s — retrying in %.1fs",
                attempt + 1,
                attempts,
                type(exc).__name__,
                delay_sec,
            )
            time.sleep(delay_sec)

    logger.warning(
        "Primary LLM exhausted %d attempts (%s); switching to fallback model (%s)",
        attempts,
        last_error,
        get_fallback_model_name(),
    )
    result = fn_fallback()
    latency_ms = round((time.perf_counter() - start_time) * 1000, 2)
    logger.info(
        "LLM call succeeded | model=fallback (%s) | retries=%d | latency_ms=%.2f",
        get_fallback_model_name(),
        attempts,
        latency_ms,
    )
    return result
