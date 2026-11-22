"""Các lỗi trả về cho màn hình báo cáo khi đọc lại một phiên đã dừng."""

from contextlib import nullcontext
from unittest.mock import Mock

import pytest
from sqlalchemy.exc import OperationalError

from src.api import session_results
from src.services import session_reports


@pytest.mark.parametrize(
    ("error", "code"),
    [
        (session_reports.EmptyTranscriptError(), 404),
        (session_reports.ReportPendingError(), 409),
        (session_reports.ExtractionError(), 502),
        (OperationalError("", {}, Exception()), 503),
    ],
)
async def test_report_error(client, monkeypatch, error, code):
    monkeypatch.setattr(session_results, "api_transaction", lambda _: nullcontext(None))
    monkeypatch.setattr(session_results, "require_session", lambda *_: Mock(status="stopped_user"))
    monkeypatch.setattr(session_results, "generate_report", Mock(side_effect=error))
    response = await client.get("/api/v1/sessions/1/report")
    assert response.status_code == code
    assert isinstance(response.json()["detail"], str)


@pytest.mark.parametrize("status", ["created", "running"])
async def test_report_before_terminal_state(client, monkeypatch, status):
    monkeypatch.setattr(session_results, "api_transaction", lambda _: nullcontext(None))
    monkeypatch.setattr(session_results, "require_session", lambda *_: Mock(status=status))
    generate = Mock()
    monkeypatch.setattr(session_results, "generate_report", generate)
    assert (await client.get("/api/v1/sessions/1/report")).status_code == 409
    generate.assert_not_called()
