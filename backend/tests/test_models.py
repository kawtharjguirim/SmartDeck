"""Modèles locaux : RAG (BGE-M3), analyse d'image (Qwen3-VL) et statut des trois modèles. Ollama est simulé."""
import pytest

from app import config, llm, rag


def test_chunk_keeps_short_text_whole_and_overlaps_long_text():
    assert rag.chunk("   ") == []
    assert rag.chunk("court") == ["court"]
    text = "a" * 2500
    pieces = rag.chunk(text, size=1000, overlap=100)
    assert len(pieces) == 3
    assert all(len(p) <= 1000 for p in pieces)


def test_select_keeps_most_relevant_chunks_in_document_order(monkeypatch):
    text = "AAAA" * 300 + "solaire photovoltaïque" + "BBBB" * 300 + "éolien offshore" + "CCCC" * 300
    pieces = rag.chunk(text)

    def fake_embed(texts):
        # La requête « solaire » ressemble au passage qui contient « solaire » ; les autres sont orthogonaux.
        vectors = []
        for t in texts:
            vectors.append([1.0, 0.0] if "solaire" in t or t == "solaire" else [0.0, 1.0])
        return vectors

    monkeypatch.setattr(rag, "embed", fake_embed)
    picked = rag.select(text, "solaire", budget=1200)
    assert "solaire" in picked
    assert len(picked) <= 1200 + len("\n...\n") * 2
    assert len(pieces) > 1


def test_select_returns_whole_text_when_it_fits(monkeypatch):
    monkeypatch.setattr(rag, "embed", lambda texts: pytest.fail("embedding should not be called"))
    assert rag.select("Texte court", "sujet", budget=500) == "Texte court"


def test_focus_source_falls_back_to_truncation_when_embedding_fails(monkeypatch):
    def down(texts):
        raise rag.EmbedError("down")

    monkeypatch.setattr(rag, "embed", down)
    long_text = "x" * (llm.SOURCE_LIMIT + 500)
    assert llm._focus_source({"title": "Titre"}, long_text) == long_text


def test_status_reports_three_models(monkeypatch):
    monkeypatch.setattr(config, "LLM_ENABLED", True)

    class Res:
        status_code = 200

        def raise_for_status(self):
            return None

        def json(self):
            return {"models": [{"name": "qwen3:8b"}, {"name": "bge-m3:latest"}]}

    monkeypatch.setattr(llm.httpx, "get", lambda *a, **k: Res())
    st = llm.status()
    assert st["reachable"] is True
    assert st["installed"] is True          # qwen3:8b
    assert st["embed_installed"] is True    # bge-m3:latest correspond à bge-m3
    assert st["vision_installed"] is False
    assert st["vision_model"] == config.OLLAMA_VISION_MODEL


def test_describe_image_uses_vision_model(monkeypatch):
    seen = {}

    def fake_chat(messages, model=None, json_mode=True, options=None):
        seen.update(model=model, json_mode=json_mode, images=messages[0].get("images"))
        return "  Histogramme des ventes : hausse de 20 %.  "

    monkeypatch.setattr(config, "LLM_ENABLED", True)
    monkeypatch.setattr(llm, "_chat", fake_chat)
    text = llm.describe_image(b"\x89PNG fake")
    assert text == "Histogramme des ventes : hausse de 20 %."
    assert seen["model"] == config.OLLAMA_VISION_MODEL
    assert seen["json_mode"] is False
    assert seen["images"] and seen["images"][0]
