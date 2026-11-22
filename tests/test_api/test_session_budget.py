"""Validation trước DB và ánh xạ lỗi API của BE-04."""

from contextlib import nullcontext
from unittest.mock import Mock

import pytest
from sqlalchemy.exc import OperationalError
from starlette.datastructures import State

from src.api import session_budget
from src.models.schemas import SessionRead
from src.services import session_store

BASE = "/api/v1/sessions"


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"campaign_id": 0},
        {"campaign_id": True},
        {"campaign_id": 2**31},
        {"campaign_id": "abc"},
        {"campaign_id": 1.5},
        {"campaign_id": 1, "rounds": 0},
        {"campaign_id": 1, "rounds": 6},
        {"campaign_id": 1, "rounds": False},
        {"campaign_id": 1, "rounds": None},
    ],
)
async def test_invalid_estimate(client, body):
    assert (await client.post(f"{BASE}/estimate", json=body)).status_code == 422


@pytest.mark.parametrize(("header", "value"), [("X-User-Id", "0"), ("X-User-Role", "guest")])
async def test_invalid_viewer_headers(client, header, value):
    assert (await client.post(f"{BASE}/1/start", headers={header: value})).status_code == 422


@pytest.mark.parametrize("session_id", ["abc", "0", "-1", str(2**31)])
async def test_invalid_session_id(client, session_id):
    assert (await client.post(f"{BASE}/{session_id}/start")).status_code == 422


async def test_outage_does_not_leak_database_details(client, monkeypatch):
    monkeypatch.setattr(session_store, "transaction", Mock(side_effect=OperationalError("", {}, Exception())))
    response = await client.post(f"{BASE}/estimate", json={"campaign_id": 1})
    assert (response.status_code, response.json()) == (503, {"detail": "PostgreSQL tạm thời không khả dụng."})


@pytest.mark.parametrize(("confirmed", "expected"), [(False, 400), (True, 503)])
async def test_start_without_worker_never_claims_session(client, monkeypatch, confirmed, expected):
    from src.main import app

    monkeypatch.setattr(app, "state", State())
    monkeypatch.setattr(session_budget, "api_transaction", lambda _: nullcontext(None))
    session = SessionRead(
        id=1, campaign_id=1, rounds=1, estimated_tokens=5400, estimated_cost_usd=0.0032, budget_confirmed=confirmed
    )
    monkeypatch.setattr(session_budget, "require_session", lambda *_: session)
    claim = Mock()
    monkeypatch.setattr(session_store, "set_running", claim)
    response = await client.post(f"{BASE}/1/start")
    assert response.status_code == expected
    claim.assert_not_called()


async def test_missing_model_key_keeps_confirmed_session_retryable(client, monkeypatch):
    from src.main import app

    monkeypatch.setattr(app, "state", State({"run_session": Mock()}))
    monkeypatch.setattr(session_budget, "get_settings", lambda: Mock(openai_api_key=""))
    monkeypatch.setattr(session_budget, "api_transaction", lambda _: nullcontext(None))
    monkeypatch.setattr(session_budget, "require_session", lambda *_: Mock(budget_confirmed=True, status="created"))
    claim = Mock()
    monkeypatch.setattr(session_store, "set_running", claim)
    response = await client.post(f"{BASE}/1/start")
    assert response.status_code == 503
    claim.assert_not_called()
