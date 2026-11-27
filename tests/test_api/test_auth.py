"""Unit tests cho đăng ký, đăng nhập, JWT và xác thực Bearer token."""

from unittest.mock import Mock

import pytest
from sqlalchemy.exc import OperationalError

from src.api import session_budget
from src.config import Settings
from src.models.schemas import UserRead
from src.services import auth_service

BASE = "/api/v1/auth"


def test_password_hash_and_verify():
    hashed_1 = auth_service.hash_password("secret123")
    hashed_2 = auth_service.hash_password("secret123")
    assert hashed_1 != hashed_2
    assert hashed_1.startswith("scrypt$")
    assert auth_service.verify_password("secret123", hashed_1) is True
    assert auth_service.verify_password("wrong-pass", hashed_1) is False
    assert auth_service.verify_password("secret123", None) is False
    assert auth_service.verify_password("secret123", "plain-text") is False


def test_jwt_create_decode_and_reject_tampered_or_expired(monkeypatch):
    monkeypatch.setattr(
        auth_service,
        "get_settings",
        lambda: Settings(auth_secret_key="unit-test-secret", auth_token_expire_hours=1),
    )
    token = auth_service.create_access_token(7, "tester@example.com", "marketer")
    payload = auth_service.decode_access_token(token)
    assert payload["sub"] == "7"
    assert payload["email"] == "tester@example.com"
    assert payload["role"] == "marketer"

    head, body, sig = token.split(".")
    tampered = f"{head}.{body}.{'A' if sig[0] != 'A' else 'B'}{sig[1:]}"
    with pytest.raises(auth_service.InvalidTokenError):
        auth_service.decode_access_token(tampered)

    monkeypatch.setattr(auth_service.time, "time", lambda: payload["exp"] + 10)
    with pytest.raises(auth_service.InvalidTokenError):
        auth_service.decode_access_token(token)


async def test_register_success_forces_marketer_role(client, monkeypatch):
    created = UserRead(
        id=3,
        email="quynhanh@example.com",
        full_name="Quỳnh Anh",
        role="marketer",
        token_quota=100_000,
        tokens_consumed=0,
    )
    register_mock = Mock(return_value=created)
    monkeypatch.setattr(auth_service, "register_user", register_mock)

    response = await client.post(
        f"{BASE}/register",
        json={"full_name": "  Quỳnh Anh ", "email": "QuynhAnh@Example.com", "password": "password123"},
    )
    assert response.status_code == 201
    data = response.json()
    assert data["token_type"] == "bearer"
    assert data["access_token"]
    assert data["user"]["email"] == "quynhanh@example.com"
    assert data["user"]["role"] == "marketer"
    register_mock.assert_called_once_with(
        full_name="Quỳnh Anh",
        email="quynhanh@example.com",
        password="password123",
    )


async def test_register_duplicate_email_returns_409(client, monkeypatch):
    monkeypatch.setattr(
        auth_service,
        "register_user",
        Mock(side_effect=auth_service.EmailAlreadyExistsError("Email này đã được đăng ký.")),
    )
    response = await client.post(
        f"{BASE}/register",
        json={"full_name": "Tester", "email": "dup@example.com", "password": "password123"},
    )
    assert response.status_code == 409


@pytest.mark.parametrize(
    "payload",
    [
        {"full_name": "A", "email": "valid@example.com", "password": "password123"},
        {"full_name": "Tester", "email": "not-an-email", "password": "password123"},
        {"full_name": "Tester", "email": "valid@example.com", "password": "123"},
    ],
)
async def test_register_invalid_payload_returns_422(client, payload):
    response = await client.post(f"{BASE}/register", json=payload)
    assert response.status_code == 422


async def test_login_success_and_wrong_credentials(client, monkeypatch):
    user = UserRead(
        id=1,
        email="marketer@example.test",
        full_name="Marketer Demo",
        role="marketer",
        token_quota=100_000,
        tokens_consumed=0,
    )
    monkeypatch.setattr(auth_service, "authenticate_user", Mock(return_value=user))
    ok = await client.post(
        f"{BASE}/login",
        json={"email": "MARKETER@example.test", "password": "demo1234"},
    )
    assert ok.status_code == 200
    assert ok.json()["user"]["id"] == 1
    assert ok.json()["access_token"]

    monkeypatch.setattr(auth_service, "authenticate_user", Mock(return_value=None))
    bad = await client.post(
        f"{BASE}/login",
        json={"email": "marketer@example.test", "password": "wrong"},
    )
    assert bad.status_code == 401


async def test_me_requires_valid_bearer_token(client, monkeypatch):
    missing = await client.get(f"{BASE}/me")
    assert missing.status_code == 401

    invalid = await client.get(f"{BASE}/me", headers={"Authorization": "Bearer bad.token.value"})
    assert invalid.status_code == 401

    user = UserRead(
        id=2,
        email="admin@example.test",
        full_name="Admin Demo",
        role="admin",
        token_quota=100_000,
        tokens_consumed=0,
    )
    token = auth_service.create_access_token(2, "admin@example.test", "admin")
    monkeypatch.setattr(auth_service, "get_user_by_id", Mock(return_value=user))

    ok = await client.get(f"{BASE}/me", headers={"Authorization": f"Bearer {token}"})
    assert ok.status_code == 200
    assert ok.json()["role"] == "admin"


async def test_auth_outage_returns_503(client, monkeypatch):
    monkeypatch.setattr(
        auth_service,
        "authenticate_user",
        Mock(side_effect=OperationalError("", {}, Exception())),
    )
    response = await client.post(
        f"{BASE}/login",
        json={"email": "marketer@example.test", "password": "demo1234"},
    )
    assert response.status_code == 503


def test_viewer_prefers_bearer_and_rejects_broken_bearer(monkeypatch):
    monkeypatch.setattr(
        auth_service,
        "get_settings",
        lambda: Settings(auth_secret_key="viewer-secret", auth_token_expire_hours=1),
    )
    token = auth_service.create_access_token(9, "dev@example.com", "admin")
    actor = session_budget.viewer(user_id=1, role="marketer", authorization=f"Bearer {token}")
    assert (actor.user_id, actor.role) == (9, "admin")

    fallback = session_budget.viewer(user_id=1, role="marketer", authorization=None)
    assert (fallback.user_id, fallback.role) == (1, "marketer")

    with pytest.raises(session_budget.HTTPException) as exc_info:
        session_budget.viewer(user_id=1, role="marketer", authorization="Bearer invalid")
    assert exc_info.value.status_code == 401
