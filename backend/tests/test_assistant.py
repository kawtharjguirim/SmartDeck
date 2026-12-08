"""Assistant de préparation : chat et réécriture de slide. Le modèle est simulé."""
import json
import uuid

import pytest

from app import config, llm


def _signup(client):
    email = f"assist-{uuid.uuid4().hex[:8]}@example.com"
    res = client.post("/api/auth/signup", json={"name": "Assist Tester", "email": email, "password": "password123"})
    assert res.status_code == 201
    return {"Authorization": f"Bearer {res.json()['token']}"}


@pytest.fixture
def llm_on(monkeypatch):
    monkeypatch.setattr(config, "LLM_ENABLED", True)


SLIDES = [
    {"id": "a1", "type": "title", "title": "Solar in Tunisia", "subtitle": "2026"},
    {"id": "b2", "type": "bullets", "title": "Why now", "bullets": ["Costs fell", "Demand grows"], "notes": "Say it."},
]


def test_chat_returns_coach_reply_and_sends_outline(client, monkeypatch, llm_on):
    seen = {}

    def fake_chat(messages, model=None, json_mode=True, options=None):
        seen["messages"] = messages
        seen["json_mode"] = json_mode
        return "  Qui est votre public principal ?  "

    monkeypatch.setattr(llm, "_chat", fake_chat)
    res = client.post("/api/assistant/chat", headers=_signup(client), json={
        "title": "Énergie", "lang": "fr", "slides": SLIDES,
        "messages": [{"role": "user", "content": "Aide-moi à préparer ma présentation"}],
    })
    assert res.status_code == 200
    assert res.json()["reply"] == "Qui est votre public principal ?"
    assert seen["json_mode"] is False
    system = seen["messages"][0]["content"]
    assert "Solar in Tunisia" in system and "Costs fell" in system
    assert "French" in system
    assert seen["messages"][-1] == {"role": "user", "content": "Aide-moi à préparer ma présentation"}


def test_chat_503_when_model_is_down(client, monkeypatch, llm_on):
    def down(*a, **k):
        raise llm.LLMError("Ollama is not reachable")

    monkeypatch.setattr(llm, "_chat", down)
    res = client.post("/api/assistant/chat", headers=_signup(client), json={
        "title": "x", "slides": SLIDES, "messages": [{"role": "user", "content": "Bonjour"}],
    })
    assert res.status_code == 503
    assert "unavailable" in res.json()["detail"]


def test_chat_rejects_assistant_as_last_message(client, llm_on):
    res = client.post("/api/assistant/chat", headers=_signup(client), json={
        "slides": SLIDES, "messages": [{"role": "assistant", "content": "Bonjour"}],
    })
    assert res.status_code == 422


def test_chat_requires_login(client):
    res = client.post("/api/assistant/chat", json={"messages": [{"role": "user", "content": "Bonjour"}]})
    assert res.status_code in (401, 403)


def test_rewrite_keeps_type_and_id(client, monkeypatch, llm_on):
    payload = {"title": "Pourquoi maintenant", "bullets": ["Les coûts ont baissé de moitié", "La demande croît"], "type": "chart"}
    monkeypatch.setattr(llm, "_chat", lambda messages, **k: json.dumps(payload, ensure_ascii=False))
    res = client.post("/api/assistant/rewrite", headers=_signup(client), json={
        "lang": "fr", "slide": SLIDES[1], "instruction": "Rends le titre plus percutant",
    })
    assert res.status_code == 200
    slide = res.json()["slide"]
    assert slide["id"] == "b2"            # identifiant conservé
    assert slide["type"] == "bullets"     # le type d'origine est imposé
    assert slide["title"] == "Pourquoi maintenant"
    assert len(slide["bullets"]) == 2


def test_rewrite_503_when_model_returns_garbage(client, monkeypatch, llm_on):
    monkeypatch.setattr(llm, "_chat", lambda messages, **k: "not json")
    res = client.post("/api/assistant/rewrite", headers=_signup(client), json={
        "slide": SLIDES[1], "instruction": "Raccourcis",
    })
    assert res.status_code == 503


def test_outline_is_compact_and_capped():
    from app.routes.assistant import OUTLINE_LIMIT, _outline

    big = [{"type": "bullets", "title": "T" * 500, "bullets": ["b" * 300] * 10} for _ in range(40)]
    text = _outline(big)
    assert len(text) <= OUTLINE_LIMIT
    assert text.startswith("1. [bullets]")
