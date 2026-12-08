"""Gom usage provider của Persona, Judge và Extractor, kể cả response sai schema."""

import threading
from typing import Any

from langchain_core.callbacks import UsageMetadataCallbackHandler


class SessionUsage(UsageMetadataCallbackHandler):
    """Mỗi worker/report sở hữu một callback riêng, truyền xuống các model con."""

    def __init__(self) -> None:
        super().__init__()
        self._usage_lock = threading.Lock()
        self.parse_error_tokens = 0

    def on_llm_error(self, error: BaseException, **kwargs: Any) -> None:
        """SDK có thể lỗi parse trước khi tạo AIMessage; HTTP 200 vẫn có usage thực."""
        response = getattr(error, "response", None)
        if not getattr(response, "is_success", False):
            return
        try:
            body = response.json()
        except ValueError:
            return
        usage = body.get("usage") if isinstance(body, dict) else None
        tokens = usage.get("total_tokens") if isinstance(usage, dict) else None
        if isinstance(tokens, int) and tokens > 0:
            with self._usage_lock:
                self.parse_error_tokens += tokens

    @property
    def total(self) -> int:
        """Usage thành công và usage lỗi đến từ hai callback loại trừ nhau."""
        with self._usage_lock:
            items = list(self.usage_metadata.values())
            parse_tokens = self.parse_error_tokens
        return parse_tokens + sum(item["total_tokens"] for item in items)
