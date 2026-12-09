"""Abonnement Pro : session Checkout, vérification de signature et webhook. Stripe est simulé."""
import hashlib
import hmac
import json
import time
import uuid

import pytest

from app import config
from app.db import connect
from app.routes import billing

SECRET = "whsec_test_secret"


def _signup(client):
    email = f"pro-{uuid.uuid4().hex[:8]}@example.com"
    res = client.post("/api/auth/signup", json={"name": "Pro Tester", "email": email, "password": "password123"})
    assert res.status_code == 201
    return {"Authorization": f"Bearer {res.json()['token']}"}, res.json()["user"]["id"]


def _sign(payload: bytes, timestamp: int, secret: str = SECRET) -> str:
    signed = str(timestamp).encode() + b"." + payload
    digest = hmac.new(secret.encode(), signed, hashlib.sha256).hexdigest()
    return f"t={timestamp},v1={digest}"


@pytest.fixture
def stripe_on(monkeypatch):
    monkeypatch.setattr(config, "STRIPE_ENABLED", True)
    monkeypatch.setattr(config, "STRIPE_WEBHOOK_SECRET", SECRET)
    monkeypatch.setattr(billing, "create_checkout_session",
                        lambda user_id, email, plan="pro", interval="month": "https://checkout.stripe.test/session-123")


def test_checkout_unavailable_without_stripe_key(client, monkeypatch):
    monkeypatch.setattr(config, "STRIPE_ENABLED", False)
    res = client.post("/api/billing/checkout", headers=_signup(client)[0])
    assert res.status_code == 503


def test_checkout_returns_stripe_url(client, stripe_on):
    headers, _ = _signup(client)
    res = client.post("/api/billing/checkout", headers=headers)
    assert res.status_code == 200
    assert res.json()["url"] == "https://checkout.stripe.test/session-123"


def test_checkout_requires_login(client, stripe_on):
    assert client.post("/api/billing/checkout").status_code == 401


def test_signature_accepts_valid_and_rejects_tampered_or_old(client):
    payload = b'{"type":"ping"}'
    now_ts = int(time.time())
    assert billing.verify_signature(payload, _sign(payload, now_ts), SECRET)
    assert not billing.verify_signature(payload + b" ", _sign(payload, now_ts), SECRET)
    assert not billing.verify_signature(payload, _sign(payload, now_ts, "whsec_other"), SECRET)
    assert not billing.verify_signature(payload, _sign(payload, now_ts - 3600), SECRET)


def test_webhook_rejects_bad_signature(client, stripe_on):
    payload = json.dumps({"type": "checkout.session.completed", "data": {"object": {}}}).encode()
    res = client.post("/api/billing/webhook", content=payload,
                      headers={"Stripe-Signature": _sign(payload, int(time.time()), "whsec_wrong")})
    assert res.status_code == 400


def test_completed_checkout_upgrades_user_to_pro(client, stripe_on):
    headers, user_id = _signup(client)
    event = {
        "type": "checkout.session.completed",
        "data": {"object": {"client_reference_id": user_id, "customer": "cus_test_123", "mode": "subscription"}},
    }
    payload = json.dumps(event).encode()
    res = client.post("/api/billing/webhook", content=payload,
                      headers={"Stripe-Signature": _sign(payload, int(time.time()))})
    assert res.status_code == 200

    # l'utilisateur est maintenant Pro : une nouvelle session est refusée
    again = client.post("/api/billing/checkout", headers=headers)
    assert again.status_code == 409

    conn = connect()
    row = conn.execute("SELECT plan, stripe_customer_id FROM users WHERE id = ?", (user_id,)).fetchone()
    conn.close()
    assert row["plan"] == "pro"
    assert row["stripe_customer_id"] == "cus_test_123"


def test_subscription_deleted_downgrades_to_free(client, stripe_on):
    headers, user_id = _signup(client)
    conn = connect()
    conn.execute("UPDATE users SET plan = 'pro', stripe_customer_id = 'cus_down' WHERE id = ?", (user_id,))
    conn.commit()
    conn.close()

    event = {"type": "customer.subscription.deleted", "data": {"object": {"customer": "cus_down"}}}
    payload = json.dumps(event).encode()
    client.post("/api/billing/webhook", content=payload,
                headers={"Stripe-Signature": _sign(payload, int(time.time()))})

    conn = connect()
    plan = conn.execute("SELECT plan FROM users WHERE id = ?", (user_id,)).fetchone()["plan"]
    conn.close()
    assert plan == "free"


def test_checkout_defaults_to_monthly(client, monkeypatch):
    seen = {}
    monkeypatch.setattr(config, "STRIPE_ENABLED", True)
    monkeypatch.setattr(billing, "create_checkout_session",
                        lambda user_id, email, plan="pro", interval="month": seen.setdefault("interval", interval) or "https://x.test")
    assert client.post("/api/billing/checkout", headers=_signup(client)[0]).status_code == 200
    assert seen["interval"] == "month"


def test_checkout_annual_passes_year_interval(client, monkeypatch):
    seen = {}
    monkeypatch.setattr(config, "STRIPE_ENABLED", True)

    def fake(user_id, email, plan="pro", interval="month"):
        seen["interval"] = interval
        return "https://x.test/annual"

    monkeypatch.setattr(billing, "create_checkout_session", fake)
    res = client.post("/api/billing/checkout", headers=_signup(client)[0], json={"interval": "year"})
    assert res.status_code == 200
    assert seen["interval"] == "year"


def test_checkout_rejects_unknown_interval(client, stripe_on):
    res = client.post("/api/billing/checkout", headers=_signup(client)[0], json={"interval": "weekly"})
    assert res.status_code == 422


PRICES = {
    ("pro", "month"): "price_pro_m",
    ("pro", "year"): "price_pro_y",
    ("team", "month"): "price_team_m",
    ("team", "year"): "price_team_y",
}


@pytest.fixture
def catalog(monkeypatch):
    monkeypatch.setattr(config, "STRIPE_PRICES", dict(PRICES))


class FakeResponse:
    def __init__(self, body, status=200):
        self.status_code = status
        self._body = body

    def json(self):
        return self._body


def test_session_uses_catalog_price_id(monkeypatch, catalog):
    sent = {}

    def fake_request(method, url, data=None, headers=None, timeout=None):
        sent.update(data)
        return FakeResponse({"url": "https://checkout.test/annual"})

    monkeypatch.setattr(billing.httpx, "request", fake_request)
    billing.create_checkout_session("user-1", "a@example.com", plan="pro", interval="year")
    assert sent["line_items[0][price]"] == "price_pro_y"
    assert "line_items[0][price_data][unit_amount]" not in sent


def test_missing_price_id_returns_503(client, monkeypatch):
    monkeypatch.setattr(config, "STRIPE_ENABLED", True)
    monkeypatch.setattr(config, "STRIPE_PRICES", {})
    res = client.post("/api/billing/checkout", headers=_signup(client)[0], json={"plan": "team", "interval": "month"})
    assert res.status_code == 503


def test_team_checkout_sends_metadata_plan(monkeypatch, catalog):
    sent = {}

    def fake_request(method, url, data=None, headers=None, timeout=None):
        sent.update(data)
        return FakeResponse({"url": "https://checkout.test/team"})

    monkeypatch.setattr(billing.httpx, "request", fake_request)
    billing.create_checkout_session("user-2", "b@example.com", plan="team", interval="month")
    assert sent["line_items[0][price]"] == "price_team_m"
    assert sent["metadata[plan]"] == "team"


def test_change_plan_updates_subscription_with_proration(client, monkeypatch, catalog):
    monkeypatch.setattr(config, "STRIPE_ENABLED", True)
    headers, user_id = _signup(client)
    conn = connect()
    conn.execute("UPDATE users SET plan = 'pro', stripe_subscription_id = 'sub_1' WHERE id = ?", (user_id,))
    conn.commit()
    conn.close()

    calls = []

    def fake_request(method, url, data=None, headers=None, timeout=None):
        calls.append((method, url, dict(data or {})))
        if method == "GET":
            return FakeResponse({"id": "sub_1", "items": {"data": [{"id": "si_1", "price": {"id": "price_pro_m"}}]}})
        return FakeResponse({"id": "sub_1"})

    monkeypatch.setattr(billing.httpx, "request", fake_request)
    res = client.post("/api/billing/change-plan", headers=headers, json={"plan": "team", "interval": "month"})
    assert res.status_code == 200
    update = [c for c in calls if c[0] == "POST"][0]
    assert update[1].endswith("/subscriptions/sub_1")
    assert update[2]["items[0][id]"] == "si_1"
    assert update[2]["items[0][price]"] == "price_team_m"
    assert update[2]["proration_behavior"] == "create_prorations"

    conn = connect()
    assert conn.execute("SELECT plan FROM users WHERE id = ?", (user_id,)).fetchone()["plan"] == "team"
    conn.close()


def test_change_plan_requires_subscription(client, monkeypatch, catalog):
    monkeypatch.setattr(config, "STRIPE_ENABLED", True)
    res = client.post("/api/billing/change-plan", headers=_signup(client)[0], json={"plan": "team"})
    assert res.status_code == 409


def test_subscription_updated_event_sets_plan_from_price(client, monkeypatch, catalog):
    monkeypatch.setattr(config, "STRIPE_WEBHOOK_SECRET", SECRET)
    headers, user_id = _signup(client)
    conn = connect()
    conn.execute("UPDATE users SET plan = 'pro', stripe_subscription_id = 'sub_2' WHERE id = ?", (user_id,))
    conn.commit()
    conn.close()
    event = {"type": "customer.subscription.updated",
             "data": {"object": {"id": "sub_2", "status": "active",
                                 "items": {"data": [{"price": {"id": "price_team_y"}}]}}}}
    payload = json.dumps(event).encode()
    client.post("/api/billing/webhook", content=payload,
                headers={"Stripe-Signature": _sign(payload, int(time.time()))})
    conn = connect()
    assert conn.execute("SELECT plan FROM users WHERE id = ?", (user_id,)).fetchone()["plan"] == "team"
    conn.close()


def test_webhook_team_checkout_sets_team_plan(client, stripe_on):
    headers, user_id = _signup(client)
    event = {
        "type": "checkout.session.completed",
        "data": {"object": {"client_reference_id": user_id, "customer": "cus_team",
                            "metadata": {"plan": "team"}}},
    }
    payload = json.dumps(event).encode()
    client.post("/api/billing/webhook", content=payload,
                headers={"Stripe-Signature": _sign(payload, int(time.time()))})
    conn = connect()
    plan = conn.execute("SELECT plan FROM users WHERE id = ?", (user_id,)).fetchone()["plan"]
    conn.close()
    assert plan == "team"
    assert client.post("/api/billing/checkout", headers=headers).status_code == 409


def test_checkout_rejects_unknown_plan(client, stripe_on):
    res = client.post("/api/billing/checkout", headers=_signup(client)[0], json={"plan": "enterprise"})
    assert res.status_code == 422
