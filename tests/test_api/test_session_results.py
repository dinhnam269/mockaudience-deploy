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


def test_store_report_persists_recommended_fixes(monkeypatch):
    """_store_report truyền đầy đủ recommended_fixes vào SQL INSERT và trả về nguyên vẹn trong ReportRead."""
    captured: dict = {}

    def fake_invoke(_messages, config=None):  # noqa: ARG001
        return {
            "overall_sentiment": "neutral",
            "pros": [{"point": "Thiết kế gọn", "citations": [1]}],
            "cons": [{"point": "Giá hơi cao", "citations": [2]}],
            "recommended_fixes": [
                {
                    "title": "Giảm giá dùng thử",
                    "new_price": "399.000đ",
                    "new_message": None,
                    "reason": "Persona cho rằng mức giá 450k hơi cao.",
                }
            ],
            "token_used": 120,
        }

    class FakeConn:
        def execute(self, stmt, params):  # noqa: ARG002
            captured["params"] = params
            row = {
                "id": 10,
                "session_id": params["id"],
                "purchase_intent_rate": params["rate"],
                "decision_breakdown": params["counts"],
                "overall_sentiment": params["overall_sentiment"],
                "pros": params["pros"],
                "cons": params["cons"],
                "recommended_fixes": params["recommended_fixes"],
            }
            return Mock(mappings=lambda: Mock(one=lambda: row))

    monkeypatch.setattr(session_reports, "RunnableLambda", lambda fn: Mock(invoke=fake_invoke))
    messages = [
        {"id": 1, "round_number": 1, "decision": "buy"},
        {"id": 2, "round_number": 1, "decision": "consider"},
    ]
    report, tokens = session_reports._store_report(FakeConn(), messages, {"id": 7, "rounds": 1})

    assert tokens == 120
    assert report is not None
    assert len(captured["params"]["recommended_fixes"]) == 1
    assert captured["params"]["recommended_fixes"][0]["title"] == "Giảm giá dùng thử"
    assert len(report.recommended_fixes) == 1
    assert report.recommended_fixes[0].new_price == "399.000đ"


def test_normalize_report_row_handles_legacy_null_fixes():
    """Report cũ có recommended_fixes=None hoặc thiếu cột vẫn đọc về [] an toàn."""
    legacy_row = {
        "id": 1,
        "session_id": 2,
        "purchase_intent_rate": 50.0,
        "decision_breakdown": {"buy": 1, "consider": 1, "not_buy": 0},
        "overall_sentiment": "neutral",
        "pros": [],
        "cons": [],
        "recommended_fixes": None,
    }
    report = session_reports._normalize_report_row(legacy_row)
    assert report.recommended_fixes == []
