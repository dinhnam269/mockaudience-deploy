"""Gom usage provider của Persona, Judge và Extractor, kể cả response sai schema."""

from typing import Any

from langchain_core.callbacks import UsageMetadataCallbackHandler


class SessionUsage(UsageMetadataCallbackHandler):
    """Mỗi worker/report sở hữu một callback riêng, truyền xuống các model con."""

    def __init__(self) -> None:
        super().__init__()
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
            self.parse_error_tokens += tokens

    @property
    def total(self) -> int:
        """Usage thành công và usage lỗi đến từ hai callback loại trừ nhau."""
        return self.parse_error_tokens + sum(item["total_tokens"] for item in self.usage_metadata.values())
