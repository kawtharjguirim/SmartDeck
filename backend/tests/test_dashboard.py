"""Tableau de bord : indicateurs, filtres, favoris, export et conseils."""
import uuid


def _signup(client):
    email = f"dash-{uuid.uuid4().hex[:8]}@example.com"
    res = client.post("/api/auth/signup", json={"name": "Dash Tester", "email": email, "password": "password123"})
    assert res.status_code == 201
    return {"Authorization": f"Bearer {res.json()['token']}"}


def _generate(client, headers, **overrides):
    body = {"title": "Deck", "lang": "en", "template": "corporate", "slides": 6}
    body.update(overrides)
    res = client.post("/api/decks/generate", json=body, headers=headers)
    assert res.status_code == 201
    return res.json()


def test_dashboard_requires_auth(client):
    assert client.get("/api/dashboard").status_code == 401


def test_dashboard_empty_account(client):
    headers = _signup(client)
    data = client.get("/api/dashboard", headers=headers).json()
    assert [s["key"] for s in data["stats"]] == ["presentations", "slides", "exports", "drafts"]
    assert all(s["value"] == 0 for s in data["stats"])
    assert data["recent"] == []
    assert data["counts"] == {"all": 0, "recent": 0, "favorites": 0, "drafts": 0}


def test_dashboard_counts_and_sparklines(client):
    headers = _signup(client)
    deck = _generate(client, headers, title="Alpha", slides=6)
    _generate(client, headers, title="Beta", slides=8, template="aurora")

    data = client.get("/api/dashboard", headers=headers).json()
    values = {s["key"]: s for s in data["stats"]}
    assert values["presentations"]["value"] == 2
    assert values["slides"]["value"] == len(deck["slides"]) + 8
    assert values["presentations"]["trend"] == 100  # période précédente vide
    assert values["presentations"]["trendUp"] is True
    assert len(values["presentations"]["spark"]) == 12
    assert values["presentations"]["spark"][-1] == 2
    assert data["counts"]["all"] == 2
    assert len(data["recent"]) == 2


def test_favorite_toggle_and_filter(client):
    headers = _signup(client)
    deck = _generate(client, headers, title="Starred")
    _generate(client, headers, title="Plain")

    res = client.patch(f"/api/decks/{deck['id']}", json={"favorite": True}, headers=headers)
    assert res.status_code == 200 and res.json()["favorite"] is True

    fav = client.get("/api/dashboard?filter=favorites", headers=headers).json()
    assert [d["title"] for d in fav["recent"]] == ["Starred"]
    assert fav["counts"]["favorites"] == 1


def test_drafts_filter_and_search(client):
    headers = _signup(client)
    _generate(client, headers, title="Quarterly review")
    draft = _generate(client, headers, title="Roadmap draft")
    client.patch(f"/api/decks/{draft['id']}", json={"status": "Draft"}, headers=headers)

    drafts = client.get("/api/dashboard?filter=drafts", headers=headers).json()
    assert [d["title"] for d in drafts["recent"]] == ["Roadmap draft"]
    assert drafts["counts"]["drafts"] == 1

    found = client.get("/api/dashboard?q=QUARTER", headers=headers).json()
    assert [d["title"] for d in found["recent"]] == ["Quarterly review"]


def test_export_is_counted_in_exports_stat(client):
    headers = _signup(client)
    deck = _generate(client, headers)
    res = client.get(f"/api/decks/{deck['id']}/export/pptx", headers=headers)
    assert res.status_code == 200

    data = client.get("/api/dashboard", headers=headers).json()
    exports = next(s for s in data["stats"] if s["key"] == "exports")
    assert exports["value"] == 1
    assert exports["spark"][-1] == 1
    assert "export" not in [i["id"] for i in data["insights"]]


def test_unknown_filter_is_rejected(client):
    headers = _signup(client)
    assert client.get("/api/dashboard?filter=bogus", headers=headers).status_code == 422


def test_activity_buckets_by_period(client):
    headers = _signup(client)
    deck = _generate(client, headers, title="Activity deck")
    client.get(f"/api/decks/{deck['id']}/export/pptx", headers=headers)

    day = client.get("/api/dashboard/activity?period=day", headers=headers).json()
    assert len(day["buckets"]) == 30
    assert day["buckets"][-1]["created"] == 1
    assert day["buckets"][-1]["exported"] == 1
    assert day["totals"] == {"created": 1, "exported": 1}

    month = client.get("/api/dashboard/activity?period=month", headers=headers).json()
    assert len(month["buckets"]) == 12
    assert month["buckets"][-1]["created"] == 1
    assert month["totals"]["exported"] == 1

    year = client.get("/api/dashboard/activity?period=year", headers=headers).json()
    assert len(year["buckets"]) >= 5
    assert year["buckets"][-1]["created"] == 1
    assert year["totals"]["created"] == 1


def test_activity_rejects_unknown_period(client):
    headers = _signup(client)
    assert client.get("/api/dashboard/activity?period=week", headers=headers).status_code == 422


def test_activity_empty_account(client):
    headers = _signup(client)
    data = client.get("/api/dashboard/activity?period=day", headers=headers).json()
    assert data["totals"] == {"created": 0, "exported": 0}
    assert all(b["created"] == 0 and b["exported"] == 0 for b in data["buckets"])


def test_other_users_do_not_leak_into_dashboard(client):
    owner = _signup(client)
    _generate(client, owner, title="Private")
    other = _signup(client)
    data = client.get("/api/dashboard", headers=other).json()
    assert data["recent"] == []
    assert data["counts"]["all"] == 0
