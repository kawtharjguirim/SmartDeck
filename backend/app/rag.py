"""Recherche sémantique (RAG) avec BGE-M3 via Ollama.

Quand la matière source dépasse la taille envoyée au modèle de rédaction, on ne la tronque pas au hasard :
on découpe le texte en passages, on calcule leurs embeddings, et on garde ceux qui sont les plus proches du sujet,
dans leur ordre d'origine. Si l'embedding est indisponible, l'appelant retombe sur la troncature simple.
"""
import math

import httpx

from . import config

CHUNK_SIZE = 1000
CHUNK_OVERLAP = 100


class EmbedError(Exception):
    """BGE-M3 est indisponible ou n'a pas renvoyé d'embeddings exploitables."""


def chunk(text: str, size: int = CHUNK_SIZE, overlap: int = CHUNK_OVERLAP) -> list[str]:
    text = text.strip()
    if len(text) <= size:
        return [text] if text else []
    pieces, start = [], 0
    while start < len(text):
        pieces.append(text[start:start + size])
        start += size - overlap
    return pieces


def embed(texts: list[str]) -> list[list[float]]:
    if config.HOSTED_LLM:
        raise EmbedError("No embedding model with the hosted provider")  # l'appelant tronque la source
    try:
        res = httpx.post(
            f"{config.OLLAMA_URL}/api/embed",
            json={"model": config.OLLAMA_EMBED_MODEL, "input": texts},
            timeout=config.OLLAMA_TIMEOUT,
        )
        res.raise_for_status()
        vectors = res.json()["embeddings"]
    except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
        raise EmbedError("Embedding model is not available") from exc
    if len(vectors) != len(texts):
        raise EmbedError("Unexpected embedding response")
    return vectors


def _cosine(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    norm = math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b))
    return dot / norm if norm else 0.0


def select(text: str, query: str, budget: int) -> str:
    """Garde les passages les plus proches de la requête, dans l'ordre du document, sans dépasser budget caractères."""
    pieces = chunk(text)
    if sum(len(p) for p in pieces) <= budget:
        return text.strip()
    vectors = embed([query or "presentation"] + pieces)
    query_vec, piece_vecs = vectors[0], vectors[1:]
    ranked = sorted(range(len(pieces)), key=lambda i: _cosine(query_vec, piece_vecs[i]), reverse=True)
    chosen, total = set(), 0
    for i in ranked:
        if total + len(pieces[i]) <= budget:
            chosen.add(i)
            total += len(pieces[i])
    return "\n...\n".join(pieces[i] for i in sorted(chosen))
