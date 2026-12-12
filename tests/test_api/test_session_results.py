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


async def test_list_sessions_returns_history_items(client, monkeypatch):
    """GET /api/v1/sessions trả về danh sách SessionHistoryItem kèm filter và sắp xếp."""
    captured: dict = {}

    def fake_list(conn, actor, *, status=None, q=None, limit=50, offset=0):  # noqa: ARG001
        captured.update({"status": status, "q": q, "limit": limit, "offset": offset})
        return [
            {
                "id": 12,
                "campaign_id": 5,
                "product_name": "SmartFlask",
                "price": "450.000đ",
                "status": "completed",
                "rounds": 3,
                "persona_count": 4,
                "purchase_intent_rate": 50.0,
                "token_used": 10000,
                "estimated_tokens": 20000,
                "estimated_cost_usd": 0.012,
                "total_cost_usd": 0.006,
                "is_batch": False,
                "batch_id": None,
                "created_at": "2026-12-12T08:00:00Z",
            }
        ]

    monkeypatch.setattr(session_results, "api_transaction", lambda _: nullcontext(None))
    monkeypatch.setattr(session_results.session_store, "list_sessions", fake_list)

    response = await client.get("/api/v1/sessions?status=completed&q=Smart&limit=20&offset=0")
    assert response.status_code == 200
    body = response.json()
    assert len(body) == 1
    assert body[0]["id"] == 12
    assert body[0]["product_name"] == "SmartFlask"
    assert body[0]["purchase_intent_rate"] == 50.0
    assert body[0]["total_cost_usd"] == 0.006
    assert captured == {"status": "completed", "q": "Smart", "limit": 20, "offset": 0}


async def test_session_detail_includes_sibling_sessions_for_batch(client, monkeypatch):
    """GET /api/v1/sessions/{id} trả về sibling_sessions khi phiên thuộc run-batch."""
    from src.api import session_budget
    from src.models.schemas import SessionRead, SiblingSessionSummary

    sample = SessionRead(
        id=21,
        campaign_id=9,
        rounds=3,
        estimated_tokens=15000,
        estimated_cost_usd=0.009,
        budget_confirmed=True,
        token_used=4500,
        status="running",
        persona_ids=[1, 2, 3],
        batch_id="batch-abc",
        sibling_sessions=[
            SiblingSessionSummary(session_id=21, group_index=1, status="running", persona_count=3),
            SiblingSessionSummary(session_id=22, group_index=2, status="completed", persona_count=3),
        ],
    )
    monkeypatch.setattr(session_budget, "api_transaction", lambda _: nullcontext(None))
    monkeypatch.setattr(session_budget, "require_session", lambda *_: sample)

    response = await client.get("/api/v1/sessions/21")
    assert response.status_code == 200
    body = response.json()
    assert body["batch_id"] == "batch-abc"
    assert len(body["sibling_sessions"]) == 2
    assert body["sibling_sessions"][0]["group_index"] == 1
    assert body["sibling_sessions"][1]["session_id"] == 22
    assert body["sibling_sessions"][1]["status"] == "completed"
