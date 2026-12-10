"""Nouvelle présentation : génération via modèle local (simulé), repli, extraction de documents, présentation vide."""
import json
import uuid

import pytest

from app import config, llm


def _signup(client):
    email = f"create-{uuid.uuid4().hex[:8]}@example.com"
    res = client.post("/api/auth/signup", json={"name": "Create Tester", "email": email, "password": "password123"})
    assert res.status_code == 201
    return {"Authorization": f"Bearer {res.json()['token']}"}


@pytest.fixture
def llm_on(monkeypatch):
    monkeypatch.setattr(config, "LLM_ENABLED", True)
    monkeypatch.setattr(config, "OLLAMA_MODEL", "qwen2.5:7b")


def _fake_model(monkeypatch, payload):
    """Remplace l'appel HTTP à Ollama par une réponse JSON fixe."""
    monkeypatch.setattr(llm, "_chat", lambda messages: json.dumps(payload, ensure_ascii=False))


SAMPLE = {
    "slides": [
        {"type": "title", "title": "Solar in Tunisia", "subtitle": "Opportunities 2026", "kicker": "Board"},
        {"type": "agenda", "title": "Agenda", "bullets": ["Context", "Market", "Plan"]},
        {"type": "bullets", "title": "Why now", "bullets": ["Costs fell by half", "Grid demand grows"], "notes": "Say it."},
        {"type": "chart", "title": "Capacity", "chart": {"labels": ["2023", "2024", "2025"], "values": [120, 180, "240"]}, "bullets": ["Strong growth"]},
        {"type": "stats", "title": "Key numbers", "stats": [{"v": "42%", "l": "Share"}, {"v": "3x", "l": "Growth"}]},
        {"type": "twocol", "title": "Risks", "left": {"h": "Risks", "items": ["Storage cost"]}, "right": {"h": "Actions", "items": ["Pilot sites"]}},
        {"type": "chart", "title": "Broken chart", "chart": {"labels": ["a"], "values": ["x"]}, "bullets": ["Fallback text"]},
        {"type": "unknown", "title": "Unknown type", "bullets": ["Becomes bullets"]},
        {"type": "bullets", "title": "Empty", "bullets": []},
    ]
}


def test_normalize_keeps_valid_slides_and_repairs_others():
    cfg = {"lang": "en", "slides": 9, "charts": True, "notes": True}
    slides = llm.normalize_deck(SAMPLE, cfg)
    types = [s["type"] for s in slides]
    assert types[0] == "title" and types[-1] == "closing"
    assert "chart" in types and "stats" in types and "twocol" in types
    chart = next(s for s in slides if s["type"] == "chart" and "chart" in s)
    assert chart["chart"]["values"] == [120.0, 180.0, 240.0]  # chaîne convertie en nombre
    assert all(s["title"] or s["type"] == "quote" for s in slides)
    assert "Empty" not in [s["title"] for s in slides]  # liste vide : écartée
    assert next(s for s in slides if s["title"] == "Why now")["notes"] == "Say it."


def test_notes_and_charts_flags_are_respected():
    cfg = {"lang": "en", "slides": 9, "charts": False, "notes": False}
    slides = llm.normalize_deck(SAMPLE, cfg)
    assert not any(s["type"] in ("chart", "stats") for s in slides)
    assert all(s["notes"] == "" for s in slides)


def test_too_few_slides_is_rejected():
    with pytest.raises(llm.LLMError):
        llm.normalize_deck({"slides": [{"type": "bullets", "bullets": []}]}, {"lang": "en"})


def test_generate_uses_local_model(client, monkeypatch, llm_on):
    _fake_model(monkeypatch, SAMPLE)
    headers = _signup(client)
    res = client.post("/api/decks/generate", headers=headers, json={
        "title": "", "lang": "en", "template": "corporate", "slides": 9,
        "text": "Solar energy in Tunisia", "files": [],
    })
    assert res.status_code == 201
    body = res.json()
    assert body["engine"] == "ollama:qwen2.5:7b"
    assert body["title"] == "Solar in Tunisia"  # titre proposé par le modèle
    assert body["slides"][0]["type"] == "title"


def test_generate_falls_back_when_model_is_down(client, monkeypatch, llm_on):
    def down(messages):
        raise llm.LLMError("Ollama is not reachable")

    monkeypatch.setattr(llm, "_chat", down)
    headers = _signup(client)
    res = client.post("/api/decks/generate", headers=headers, json={"title": "Fallback deck", "slides": 6})
    assert res.status_code == 201
    assert res.json()["engine"] == "template"
    assert len(res.json()["slides"]) == 6


def test_invalid_json_from_model_falls_back(client, monkeypatch, llm_on):
    monkeypatch.setattr(llm, "_chat", lambda messages: "not json at all")
    headers = _signup(client)
    res = client.post("/api/decks/generate", headers=headers, json={"title": "Bad json", "slides": 6})
    assert res.json()["engine"] == "template"


def test_prompt_contains_source_and_language(monkeypatch):
    cfg = {"lang": "fr", "slides": 7, "title": "Test", "charts": True, "notes": True}
    messages = llm.build_messages(cfg, "Le marché solaire croît vite.")
    user = messages[1]["content"]
    assert "French" in user and "exactly 7 slides" in user
    assert "Le marché solaire croît vite." in user


def test_ai_status_reports_disabled_in_tests(client):
    headers = _signup(client)
    data = client.get("/api/ai/status", headers=headers).json()
    assert data["enabled"] is False and data["reachable"] is False and data["model"]


def test_extract_text_document(client):
    headers = _signup(client)
    files = [("files", ("notes.md", "# Plan\nSolaire en Tunisie".encode("utf-8"), "text/markdown"))]
    res = client.post("/api/ai/extract", headers=headers, files=files)
    assert res.status_code == 200
    body = res.json()
    assert body["files"][0]["name"] == "notes.md" and body["files"][0]["error"] is None
    assert "Solaire en Tunisie" in body["text"]


def test_extract_image_visual_description(client, monkeypatch):
    headers = _signup(client)
    png = (
        b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
        b"\x08\x06\x00\x00\x00\x1f\x15\xc4\x89\x00\x00\x00\rIDAT"
        b"\x08\xd7c\xf8\xcf\xc0\xf0\x1f\x00\x05\x00\x01"
        b"\xff\x91\x9a\x9d\x01\x00\x00\x00\x00IEND\xaeB`\x82"
    )
    monkeypatch.setattr(llm, "describe_image", lambda data: "Photo of a red sunset over the sea")
    files = [("files", ("photo.png", png, "image/png"))]
    body = client.post("/api/ai/extract", headers=headers, files=files).json()
    assert body["files"][0]["error"] is None
    assert "Visual description: Photo of a red sunset over the sea" in body["text"]


def test_extract_rejects_unsupported_and_oversized(client, monkeypatch):
    headers = _signup(client)
    monkeypatch.setattr(config, "MAX_UPLOAD_BYTES", 10)
    files = [
        ("files", ("virus.exe", b"MZ", "application/octet-stream")),
        ("files", ("big.txt", b"x" * 50, "text/plain")),
    ]
    body = client.post("/api/ai/extract", headers=headers, files=files).json()
    errors = {f["name"]: f["error"] for f in body["files"]}
    assert errors["virus.exe"] == "Unsupported file type"
    assert errors["big.txt"] == "File is larger than 5 MB"


def test_blank_deck_has_title_and_closing(client):
    headers = _signup(client)
    res = client.post("/api/decks/blank", headers=headers)
    assert res.status_code == 201
    assert [s["type"] for s in res.json()["slides"]] == ["title", "closing"]
