"""Tests d'intégration de l'API (inscription, présentations, export, isolation des comptes)."""
import uuid

PW = "password123"
GEN = {"title": "Test deck", "lang": "en", "template": "corporate", "slides": 9}


def signup(client, name="Test User"):
    email = f"{uuid.uuid4().hex[:10]}@example.com"
    r = client.post("/api/auth/signup", json={"name": name, "email": email, "password": PW})
    assert r.status_code == 201, r.text
    return email, r.json()["token"]


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def test_health_and_templates(client):
    assert client.get("/api/health").json() == {"status": "ok"}
    templates = client.get("/api/templates").json()
    assert len(templates) == 15
    assert {t["id"] for t in templates} >= {"corporate", "sunset"}


def test_signup_me_logout_login(client):
    email, token = signup(client)
    me = client.get("/api/me", headers=auth(token))
    assert me.status_code == 200 and me.json()["email"] == email
    assert client.post("/api/auth/logout", headers=auth(token)).status_code == 200
    assert client.get("/api/me", headers=auth(token)).status_code == 401
    assert client.post("/api/auth/login", json={"email": email, "password": PW}).status_code == 200
    assert client.post("/api/auth/login", json={"email": email, "password": "wrong-password"}).status_code == 401


def test_duplicate_signup_rejected(client):
    email, _ = signup(client)
    r = client.post("/api/auth/signup", json={"name": "Again", "email": email, "password": PW})
    assert r.status_code == 409


def test_requires_authentication(client):
    assert client.get("/api/decks").status_code == 401


def test_generate_and_crud(client):
    _, token = signup(client)
    r = client.post("/api/decks/generate", json=GEN, headers=auth(token))
    assert r.status_code == 201, r.text
    deck = r.json()
    assert deck["title"] == "Test deck" and deck["author"] == "SmartDeck AI"
    slides = deck["slides"]
    assert len(slides) == 9
    assert slides[0]["type"] == "title" and slides[-1]["type"] == "closing"

    assert len(client.get("/api/decks", headers=auth(token)).json()) == 1
    renamed = client.patch(f"/api/decks/{deck['id']}", json={"title": "Renamed"}, headers=auth(token))
    assert renamed.json()["title"] == "Renamed"

    dup = client.post(f"/api/decks/{deck['id']}/duplicate", headers=auth(token))
    assert dup.status_code == 201 and dup.json()["id"] != deck["id"]

    regen = client.post(f"/api/decks/{deck['id']}/slides/2/regenerate", headers=auth(token))
    assert regen.status_code == 200
    assert regen.json()["slides"][2]["id"] == slides[2]["id"]

    assert client.delete(f"/api/decks/{deck['id']}", headers=auth(token)).status_code == 200
    assert client.get(f"/api/decks/{deck['id']}", headers=auth(token)).status_code == 404


def test_search_and_filter(client):
    _, token = signup(client)
    client.post("/api/decks/generate", json={**GEN, "title": "Alpha plan"}, headers=auth(token))
    client.post("/api/decks/generate", json={**GEN, "title": "Beta notes", "lang": "fr"}, headers=auth(token))
    assert len(client.get("/api/decks?q=alpha", headers=auth(token)).json()) == 1
    assert len(client.get("/api/decks?lang=fr", headers=auth(token)).json()) == 1


def test_accounts_are_isolated(client):
    _, owner = signup(client)
    _, other = signup(client)
    deck = client.post("/api/decks/generate", json=GEN, headers=auth(owner)).json()
    assert client.get(f"/api/decks/{deck['id']}", headers=auth(other)).status_code == 404
    assert client.get("/api/decks", headers=auth(other)).json() == []


def test_pptx_export(client):
    _, token = signup(client)
    deck = client.post("/api/decks/generate", json=GEN, headers=auth(token)).json()
    r = client.get(f"/api/decks/{deck['id']}/export/pptx", headers=auth(token))
    assert r.status_code == 200
    assert r.content[:2] == b"PK"  # un .pptx est une archive ZIP
    assert "presentationml" in r.headers["content-type"]


def test_settings_and_notifications(client):
    _, token = signup(client)
    r = client.patch("/api/me/settings", json={"defLang": "fr", "defSlides": 15, "n_updates": True},
                     headers=auth(token))
    assert r.json()["defLang"] == "fr" and r.json()["defSlides"] == 15
    assert client.get("/api/me", headers=auth(token)).json()["settings"]["n_updates"] is True
    client.post("/api/decks/generate", json=GEN, headers=auth(token))
    notes = client.get("/api/me/notifications", headers=auth(token)).json()
    assert any("generated" in n["text"] for n in notes)
    assert client.post("/api/me/notifications/read-all", headers=auth(token)).status_code == 200


def test_password_change(client):
    email, token = signup(client)
    bad = client.post("/api/me/password", json={"current": "nope-nope", "new": "newpassword1"}, headers=auth(token))
    assert bad.status_code == 400
    ok = client.post("/api/me/password", json={"current": PW, "new": "newpassword1"}, headers=auth(token))
    assert ok.status_code == 200
    assert client.post("/api/auth/login", json={"email": email, "password": "newpassword1"}).status_code == 200
