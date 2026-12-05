"""Connexion Google : flux OAuth complet avec un faux Google (aucun appel réseau)."""
import httpx
import pytest
from urllib.parse import parse_qs, urlparse

from app import config, google_oauth
from app.db import connect
from app.routes.auth import OAUTH_COOKIE, OAUTH_PATH


@pytest.fixture
def google_on(monkeypatch):
    monkeypatch.setattr(config, "GOOGLE_ENABLED", True)
    monkeypatch.setattr(config, "GOOGLE_CLIENT_ID", "test-client.apps.googleusercontent.com")
    monkeypatch.setattr(config, "GOOGLE_CLIENT_SECRET", "test-secret")
    monkeypatch.setattr(config, "FRONTEND_URL", "http://localhost:3000")


def _location(resp) -> str:
    return resp.headers["location"]


def _state_from(resp) -> str:
    return parse_qs(urlparse(_location(resp)).query)["state"][0]


def test_config_reports_demo_mode_by_default(client, monkeypatch):
    monkeypatch.setattr(config, "GOOGLE_ENABLED", False)
    assert client.get("/api/auth/google/config").json() == {"enabled": False}


def test_start_without_credentials_goes_back_to_login(client, monkeypatch):
    monkeypatch.setattr(config, "GOOGLE_ENABLED", False)
    r = client.get("/api/auth/google/start", follow_redirects=False)
    assert r.status_code == 303
    assert _location(r) == "http://localhost:3000/login?error=google_demo_only"


def test_start_redirects_to_google_with_state(client, google_on):
    r = client.get("/api/auth/google/start", follow_redirects=False)
    url = urlparse(_location(r))
    assert url.netloc == "accounts.google.com"
    query = parse_qs(url.query)
    assert query["client_id"] == ["test-client.apps.googleusercontent.com"]
    assert query["scope"] == ["openid email profile"]
    assert query["response_type"] == ["code"]
    assert len(query["state"][0]) > 20


def _fake_google(monkeypatch, *, email="ada@example.com", verified=True, name="Ada Lovelace", fail=None):
    def fake_fetch(code):
        assert code == "auth-code"
        if fail:
            raise google_oauth.GoogleError(fail)
        if not verified:
            raise google_oauth.GoogleError("Your Google email address is not verified.")
        return {"email": email, "name": name}

    monkeypatch.setattr(google_oauth, "fetch_profile", fake_fetch)


def _ticket_from(resp) -> str:
    return parse_qs(urlparse(_location(resp)).query)["google_ticket"][0]


def test_full_flow_creates_account_and_session(client, google_on, monkeypatch):
    _fake_google(monkeypatch, email="new.user@example.com", name="New User")
    state = _state_from(client.get("/api/auth/google/start", follow_redirects=False))

    r = client.get(f"/api/auth/google/callback?code=auth-code&state={state}", follow_redirects=False)
    assert r.status_code == 303
    assert _location(r).startswith("http://localhost:3000/login?google_ticket=")

    ex = client.post("/api/auth/google/exchange", json={"ticket": _ticket_from(r)})
    assert ex.status_code == 200, ex.text
    body = ex.json()
    assert body["user"]["email"] == "new.user@example.com"
    assert body["user"]["googleConnected"] is True

    me = client.get("/api/me", headers={"Authorization": f"Bearer {body['token']}"})
    assert me.status_code == 200
    assert me.json()["email"] == "new.user@example.com"


def test_existing_email_account_is_reused(client, google_on, monkeypatch):
    signup = client.post(
        "/api/auth/signup",
        json={"name": "Existing", "email": "existing.google@example.com", "password": "password123"},
    )
    assert signup.status_code == 201
    _fake_google(monkeypatch, email="existing.google@example.com")
    state = _state_from(client.get("/api/auth/google/start", follow_redirects=False))
    r = client.get(f"/api/auth/google/callback?code=auth-code&state={state}", follow_redirects=False)
    body = client.post("/api/auth/google/exchange", json={"ticket": _ticket_from(r)}).json()
    assert body["user"]["name"] == "Existing"
    assert body["user"]["googleConnected"] is True


def test_state_is_single_use(client, google_on, monkeypatch):
    _fake_google(monkeypatch)
    state = _state_from(client.get("/api/auth/google/start", follow_redirects=False))
    first = client.get(f"/api/auth/google/callback?code=auth-code&state={state}", follow_redirects=False)
    assert "google_ticket" in _location(first)
    # Même état rejoué avec le même navigateur (cookie remis à la main) : refusé.
    client.cookies.set(OAUTH_COOKIE, state, path=OAUTH_PATH)
    second = client.get(f"/api/auth/google/callback?code=auth-code&state={state}", follow_redirects=False)
    assert _location(second).endswith("error=google_expired")


def test_callback_from_another_browser_is_refused(client, google_on, monkeypatch):
    """Un lien de retour préparé ailleurs ne doit pas connecter le navigateur de la victime."""
    _fake_google(monkeypatch)
    state = _state_from(client.get("/api/auth/google/start", follow_redirects=False))
    client.cookies.clear()
    r = client.get(f"/api/auth/google/callback?code=auth-code&state={state}", follow_redirects=False)
    assert _location(r).endswith("error=google_invalid")


def test_unknown_state_is_rejected(client, google_on, monkeypatch):
    _fake_google(monkeypatch)
    client.cookies.set(OAUTH_COOKIE, "forged", path=OAUTH_PATH)
    r = client.get("/api/auth/google/callback?code=auth-code&state=forged", follow_redirects=False)
    assert _location(r).endswith("error=google_expired")


def test_user_cancel_returns_to_login(client, google_on):
    r = client.get("/api/auth/google/callback?error=access_denied", follow_redirects=False)
    assert _location(r).endswith("error=google_cancelled")


def test_unverified_email_is_refused(client, google_on, monkeypatch):
    _fake_google(monkeypatch, verified=False)
    state = _state_from(client.get("/api/auth/google/start", follow_redirects=False))
    r = client.get(f"/api/auth/google/callback?code=auth-code&state={state}", follow_redirects=False)
    assert _location(r).endswith("error=google_failed")


def test_ticket_cannot_be_reused_or_forged(client, google_on, monkeypatch):
    _fake_google(monkeypatch)
    state = _state_from(client.get("/api/auth/google/start", follow_redirects=False))
    ticket = _ticket_from(client.get(f"/api/auth/google/callback?code=auth-code&state={state}", follow_redirects=False))
    assert client.post("/api/auth/google/exchange", json={"ticket": ticket}).status_code == 200
    assert client.post("/api/auth/google/exchange", json={"ticket": ticket}).status_code == 400
    assert client.post("/api/auth/google/exchange", json={"ticket": "x" * 30}).status_code == 400


def test_expired_ticket_is_refused(client, google_on, monkeypatch):
    _fake_google(monkeypatch)
    state = _state_from(client.get("/api/auth/google/start", follow_redirects=False))
    ticket = _ticket_from(client.get(f"/api/auth/google/callback?code=auth-code&state={state}", follow_redirects=False))
    db = connect()
    db.execute("UPDATE oauth_tickets SET expires_at = 0 WHERE ticket = ?", (ticket,))
    db.commit()
    db.close()
    assert client.post("/api/auth/google/exchange", json={"ticket": ticket}).status_code == 400


def test_fetch_profile_reads_verified_userinfo(monkeypatch, google_on):
    calls = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append((request.method, str(request.url)))
        if request.url.path == "/token":
            assert b"grant_type=authorization_code" in request.content
            return httpx.Response(200, json={"access_token": "at-123"})
        assert request.headers["authorization"] == "Bearer at-123"
        return httpx.Response(200, json={"email": "Ada@Example.com", "email_verified": True, "name": "Ada"})

    real_client = httpx.Client
    monkeypatch.setattr(
        google_oauth.httpx,
        "Client",
        lambda **kw: real_client(transport=httpx.MockTransport(handler), **kw),
    )
    assert google_oauth.fetch_profile("auth-code") == {"email": "ada@example.com", "name": "Ada"}
    assert [c[0] for c in calls] == ["POST", "GET"]


def test_fetch_profile_reports_network_failure(monkeypatch, google_on):
    def handler(request):
        raise httpx.ConnectError("boom", request=request)

    real_client = httpx.Client
    monkeypatch.setattr(
        google_oauth.httpx,
        "Client",
        lambda **kw: real_client(transport=httpx.MockTransport(handler), **kw),
    )
    with pytest.raises(google_oauth.GoogleError, match="Could not reach Google"):
        google_oauth.fetch_profile("auth-code")
