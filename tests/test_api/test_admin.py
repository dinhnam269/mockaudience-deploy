"""Unit tests cho BE-08: Admin RBAC (403 cho marketer, 401 thiếu token) và 4 API Admin."""

from contextlib import nullcontext
from unittest.mock import Mock

from src.api import admin as admin_api
from src.models.schemas import AdminMetricsRead, PersonaRead, UserRead
from src.services import admin_store, auth_service

BASE = "/api/v1/admin"


def _sample_persona(status: str = "draft") -> PersonaRead:
    return PersonaRead(
        id=10,
        source_uuid=None,
        name="Lê Minh Tâm",
        sex="Nam",
        age=32,
        occupation="Kỹ sư phần mềm",
        zone="Đô Thị",
        region="Đông Nam Bộ",
        background="Làm việc tại TP.HCM.",
        income_level="Khá",
        pain_points=["Giá cao", "Ngại bảo hành phức tạp"],
        buying_triggers=["Review uy tín"],
        speaking_style="Ngắn gọn, thực tế",
        system_prompt="Bạn là Lê Minh Tâm.",
        status=status,
    )


async def test_admin_requires_auth_returns_401(client):
    res = await client.post(f"{BASE}/personas/1/approve")
    assert res.status_code == 401


async def test_marketer_token_forbidden_403_on_admin_apis(client, monkeypatch):
    marketer_token = auth_service.create_access_token(1, "marketer@example.test", "marketer")
    headers = {"Authorization": f"Bearer {marketer_token}"}

    for method, path, body in (
        ("get", f"{BASE}/personas/pending", None),
        ("post", f"{BASE}/personas/1/approve", None),
        ("get", f"{BASE}/metrics", None),
        ("get", f"{BASE}/users", None),
        ("patch", f"{BASE}/users/1/quota", {"token_quota": 200000}),
    ):
        res = await getattr(client, method)(path, headers=headers, json=body) if body else await getattr(client, method)(path, headers=headers)
        assert res.status_code == 403


async def test_admin_token_can_list_and_approve_personas(client, monkeypatch):
    admin_token = auth_service.create_access_token(2, "admin@example.test", "admin")
    headers = {"Authorization": f"Bearer {admin_token}"}
    monkeypatch.setattr(admin_api, "api_transaction", lambda _: nullcontext(None))

    draft = _sample_persona("draft")
    published = _sample_persona("published")
    monkeypatch.setattr(admin_store, "list_pending_personas", Mock(return_value=[draft]))
    monkeypatch.setattr(admin_store, "approve_persona", Mock(return_value=published))

    pending_res = await client.get(f"{BASE}/personas/pending", headers=headers)
    assert pending_res.status_code == 200
    assert pending_res.json()[0]["status"] == "draft"

    approve_res = await client.post(f"{BASE}/personas/10/approve", headers=headers)
    assert approve_res.status_code == 200
    assert approve_res.json()["status"] == "published"

    monkeypatch.setattr(admin_store, "approve_persona", Mock(return_value=None))
    missing_res = await client.post(f"{BASE}/personas/999/approve", headers=headers)
    assert missing_res.status_code == 404


async def test_admin_metrics_and_user_quota(client, monkeypatch):
    admin_token = auth_service.create_access_token(2, "admin@example.test", "admin")
    headers = {"Authorization": f"Bearer {admin_token}"}
    monkeypatch.setattr(admin_api, "api_transaction", lambda _: nullcontext(None))

    metrics = AdminMetricsRead(
        total_users=2,
        total_campaigns=3,
        total_sessions=4,
        completed_sessions=3,
        failed_sessions=1,
        total_messages=24,
        total_tokens_used=12000,
        estimated_total_cost_usd=0.0072,
        total_retries=2,
        blocked_messages=1,
        guardrail_pass_rate=95.8,
        pending_personas=1,
        avg_turn_latency_sec=1.45,
    )
    monkeypatch.setattr(admin_store, "get_admin_metrics", Mock(return_value=metrics))

    metrics_res = await client.get(f"{BASE}/metrics", headers=headers)
    assert metrics_res.status_code == 200
    assert metrics_res.json()["guardrail_pass_rate"] == 95.8

    updated_user = UserRead(
        id=1,
        email="marketer@example.test",
        full_name="Marketer Demo",
        role="marketer",
        token_quota=500000,
        tokens_consumed=1200,
    )
    monkeypatch.setattr(admin_store, "list_users", Mock(return_value=[updated_user]))
    monkeypatch.setattr(admin_store, "update_user_quota", Mock(return_value=updated_user))

    users_res = await client.get(f"{BASE}/users", headers=headers)
    assert users_res.status_code == 200
    assert users_res.json()[0]["email"] == "marketer@example.test"

    quota_res = await client.patch(f"{BASE}/users/1/quota", headers=headers, json={"token_quota": 500000})
    assert quota_res.status_code == 200
    assert quota_res.json()["token_quota"] == 500000

    monkeypatch.setattr(admin_store, "update_user_quota", Mock(return_value=None))
    missing_user = await client.patch(f"{BASE}/users/999/quota", headers=headers, json={"token_quota": 500000})
    assert missing_user.status_code == 404
