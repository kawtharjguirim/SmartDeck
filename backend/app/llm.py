"""Génération de présentations avec un modèle local (Ollama).

Le modèle reçoit la configuration et la matière source, puis renvoie un plan au format JSON.
La réponse est validée et normalisée ici : seuls les types de slides connus et les champs attendus
sont conservés. Si Ollama est absent ou si la réponse n'est pas exploitable, l'appelant bascule
sur le générateur déterministe (content.generate_deck).
"""
import base64
import json
import uuid

import httpx

from . import config, rag
from .content import LANGS

SLIDE_TYPES = ("title", "agenda", "bullets", "chart", "twocol", "process", "stats", "quote", "closing")
VISUAL_TYPES = ("chart", "process", "stats")
LANG_NAMES = {"en": "English", "fr": "French", "ar": "Arabic"}
SOURCE_LIMIT = 12000  # caractères de matière source envoyés au modèle

SYSTEM_PROMPT = (
    "You are an expert presentation writer. Reply with one valid JSON object and nothing else. "
    "No markdown, no comments."
)

SCHEMA_EXAMPLE = {
    "slides": [
        {"type": "title", "title": "...", "subtitle": "...", "kicker": "..."},
        {"type": "agenda", "title": "...", "bullets": ["..."]},
        {"type": "bullets", "title": "...", "bullets": ["..."], "notes": "..."},
        {"type": "chart", "title": "...", "chart": {"labels": ["2022", "2023"], "values": [10, 20]}, "bullets": ["..."]},
        {"type": "twocol", "title": "...", "left": {"h": "...", "items": ["..."]}, "right": {"h": "...", "items": ["..."]}},
        {"type": "process", "title": "...", "steps": [{"t": "...", "d": "..."}]},
        {"type": "stats", "title": "...", "stats": [{"v": "42%", "l": "..."}]},
        {"type": "quote", "quote": "...", "author": "..."},
        {"type": "closing", "title": "...", "subtitle": "..."},
    ]
}


class LLMError(Exception):
    """Le modèle est indisponible ou sa réponse n'est pas exploitable."""


def status() -> dict:
    """État d'Ollama : joignable, et présence des trois modèles du moteur (rédaction, vision, embeddings)."""
    if config.LLM_ENABLED and config.HOSTED_LLM:
        # Fournisseur hébergé : on vérifie que les modèles configurés existent encore chez lui.
        # Pas de modèle d'embeddings : la source longue est simplement tronquée.
        hosted = {"enabled": True, "model": config.LLM_MODEL, "vision_model": config.LLM_VISION_MODEL,
                  "embed_model": "", "embed_installed": False}
        try:
            res = httpx.get(f"{config.LLM_API_BASE}/models", timeout=5.0,
                            headers={"Authorization": f"Bearer {config.LLM_API_KEY}"})
            res.raise_for_status()
            models = sorted(m.get("id", "") for m in res.json().get("data", []))
        except (httpx.HTTPError, ValueError, AttributeError):
            return {**hosted, "reachable": False, "installed": False, "vision_installed": False, "models": []}
        return {**hosted, "reachable": True, "installed": config.LLM_MODEL in models,
                "vision_installed": config.LLM_VISION_MODEL in models, "models": models}
    base = {
        "enabled": config.LLM_ENABLED,
        "model": config.OLLAMA_MODEL,
        "vision_model": config.OLLAMA_VISION_MODEL,
        "embed_model": config.OLLAMA_EMBED_MODEL,
    }
    empty = {**base, "reachable": False, "installed": False, "vision_installed": False, "embed_installed": False, "models": []}
    if not config.LLM_ENABLED:
        return empty
    try:
        res = httpx.get(f"{config.OLLAMA_URL}/api/tags", timeout=2.0)
        res.raise_for_status()
        models = [m.get("name", "") for m in res.json().get("models", [])]
    except (httpx.HTTPError, ValueError):
        return empty
    return {
        **base,
        "reachable": True,
        "installed": _has(models, config.OLLAMA_MODEL),
        "vision_installed": _has(models, config.OLLAMA_VISION_MODEL),
        "embed_installed": _has(models, config.OLLAMA_EMBED_MODEL),
        "models": models,
    }


def _has(models: list[str], wanted: str) -> bool:
    """Ollama liste « bge-m3:latest » pour un modèle pulled sans tag : on compare avec le tag implicite."""
    names = {m if ":" in m else f"{m}:latest" for m in models}
    return (wanted if ":" in wanted else f"{wanted}:latest") in names


def build_messages(cfg: dict, source_text: str) -> list[dict]:
    lang = cfg.get("lang", "en")
    charts = cfg.get("charts", True)
    notes = cfg.get("notes", True)
    n = max(5, min(30, int(cfg.get("slides", 10))))
    allowed = [t for t in SLIDE_TYPES if charts or t not in VISUAL_TYPES]
    source = (source_text or "").strip()[:SOURCE_LIMIT]
    lines = [
        f"Write a presentation with exactly {n} slides.",
        f"Language of every text field: {LANG_NAMES.get(lang, 'English')}. Do not mix languages.",
        f"Title: {cfg.get('title') or 'not given: invent a short, fitting title for the first slide'}.",
        f"Audience: {cfg.get('audience', 'Executives')}. Objective: {cfg.get('objective', 'Inform')}. "
        f"Style: {cfg.get('style', 'Professional')}.",
        f"Allowed slide types: {', '.join(allowed)}.",
        "Structure: slide 1 is a title slide, slide 2 an agenda, the last slide a closing slide. "
        "Use a variety of the other types.",
        "Keep bullets short (at most 15 words each). Use concrete, specific content, never placeholders.",
        "Chart values must be numbers. Put one bullet list per slide (3 to 5 items) when a list fits.",
        f"Speaker notes: {'include a short note for each slide' if notes else 'leave every notes field empty'}.",
        f"JSON shape (example with one slide of each type): {json.dumps(SCHEMA_EXAMPLE, ensure_ascii=False)}",
    ]
    if source:
        lines.append("Use the following source material as the basis of the content:\n---\n" + source + "\n---")
    else:
        lines.append(f"Brief from the author: {(cfg.get('text') or '').strip() or cfg.get('title') or 'free choice'}")
    return [{"role": "system", "content": SYSTEM_PROMPT}, {"role": "user", "content": "\n".join(lines)}]


def _chat(messages: list[dict], model: str | None = None, json_mode: bool = True,
          options: dict | None = None) -> str:
    """Appel /api/chat. Le mode réflexion de Qwen3 est désactivé : on veut la réponse directement."""
    if config.HOSTED_LLM:
        return _chat_hosted(messages, model, json_mode, options)
    payload = {
        "model": model or config.OLLAMA_MODEL,
        "messages": messages,
        "stream": False,
        "think": False,
        "options": options or {"temperature": 0.4, "num_ctx": 8192},
    }
    if json_mode:
        payload["format"] = "json"
    try:
        res = httpx.post(f"{config.OLLAMA_URL}/api/chat", json=payload, timeout=config.OLLAMA_TIMEOUT)
    except httpx.HTTPError as exc:
        raise LLMError("Ollama is not reachable") from exc
    if res.status_code != 200:
        raise LLMError(f"Ollama returned HTTP {res.status_code}")
    try:
        return res.json()["message"]["content"]
    except (ValueError, KeyError, TypeError) as exc:
        raise LLMError("Unexpected response from Ollama") from exc


def _chat_hosted(messages: list[dict], model: str | None, json_mode: bool, options: dict | None) -> str:
    """Même appel que _chat, vers une API compatible OpenAI (/chat/completions)."""
    vision = model == config.OLLAMA_VISION_MODEL
    converted = []
    for m in messages:
        if m.get("images"):  # format Ollama -> parties de contenu OpenAI
            parts = [{"type": "text", "text": m["content"]}]
            parts += [{"type": "image_url", "image_url": {"url": f"data:image/png;base64,{img}"}} for img in m["images"]]
            converted.append({"role": m["role"], "content": parts})
        else:
            converted.append({"role": m["role"], "content": m["content"]})
    payload = {
        "model": config.LLM_VISION_MODEL if vision else config.LLM_MODEL,
        "messages": converted,
        "temperature": (options or {}).get("temperature", 0.4),
    }
    if json_mode:
        payload["response_format"] = {"type": "json_object"}
    try:
        res = httpx.post(f"{config.LLM_API_BASE}/chat/completions", json=payload, timeout=config.LLM_TIMEOUT,
                         headers={"Authorization": f"Bearer {config.LLM_API_KEY}"})
    except httpx.HTTPError as exc:
        raise LLMError("The AI provider is not reachable") from exc
    if res.status_code != 200:
        try:  # message d'erreur du fournisseur (jamais la clé), visible dans les journaux Render
            detail = str(res.json().get("error", {}).get("message", ""))[:200]
        except (ValueError, AttributeError):
            detail = ""
        raise LLMError(f"The AI provider returned HTTP {res.status_code}" + (f": {detail}" if detail else ""))
    try:
        return res.json()["choices"][0]["message"]["content"]
    except (ValueError, KeyError, IndexError, TypeError) as exc:
        raise LLMError("Unexpected response from the AI provider") from exc


def _text(value, limit: int = 200) -> str:
    return str(value).strip()[:limit] if value is not None else ""


def _dict(value) -> dict:
    return value if isinstance(value, dict) else {}


def _list(value) -> list:
    return value if isinstance(value, list) else []


def _items(value, limit: int = 6, size: int = 200) -> list[str]:
    if not isinstance(value, list):
        return []
    return [_text(v, size) for v in value if _text(v, size)][:limit]


def normalize_slide(raw: dict, cfg: dict, index: int) -> dict | None:
    """Renvoie une slide au format de l'éditeur, ou None si le contenu n'est pas exploitable."""
    if not isinstance(raw, dict):
        return None
    kind = raw.get("type")
    if kind not in SLIDE_TYPES:
        kind = "bullets"
    if not cfg.get("charts", True) and kind in VISUAL_TYPES:
        kind = "bullets"

    slide = {"id": uuid.uuid4().hex[:10], "type": kind, "title": _text(raw.get("title"), 120)}
    if kind == "title":
        slide["kicker"] = _text(raw.get("kicker"), 120)
        slide["subtitle"] = _text(raw.get("subtitle"), 200)
    elif kind == "closing":
        slide["subtitle"] = _text(raw.get("subtitle"), 200)
    elif kind == "agenda":
        slide["bullets"] = _items(raw.get("bullets"))
        if not slide["bullets"]:
            return None
    elif kind == "bullets":
        slide["bullets"] = _items(raw.get("bullets"), limit=6)
        if not slide["bullets"]:
            return None
    elif kind == "chart":
        chart = _dict(raw.get("chart"))
        labels_raw = chart.get("labels") if isinstance(chart.get("labels"), list) else []
        labels = [_text(v, 20) for v in labels_raw][:8]
        values_raw = chart.get("values") if isinstance(chart.get("values"), list) else []
        try:
            values = [round(float(values_raw[i]), 2) for i in range(len(labels))]
        except (TypeError, ValueError, IndexError):
            values = []
        if len(labels) < 2 or len(values) != len(labels):
            kind = "bullets"  # graphique inexploitable : on garde le texte
            slide["type"] = kind
            slide["bullets"] = _items(raw.get("bullets"))
            if not slide["bullets"]:
                return None
        else:
            slide["chart"] = {"labels": labels, "values": values}
            slide["bullets"] = _items(raw.get("bullets"), limit=3)
    elif kind == "twocol":
        left, right = _dict(raw.get("left")), _dict(raw.get("right"))
        l_items, r_items = _items(left.get("items"), limit=4), _items(right.get("items"), limit=4)
        if not l_items or not r_items:
            slide["type"] = "bullets"
            slide["bullets"] = (l_items + r_items)[:6]
            if not slide["bullets"]:
                return None
        else:
            slide["left"] = {"h": _text(left.get("h"), 60), "items": l_items}
            slide["right"] = {"h": _text(right.get("h"), 60), "items": r_items}
    elif kind == "process":
        steps = []
        for step in _list(raw.get("steps"))[:6]:
            if isinstance(step, dict) and _text(step.get("t"), 60):
                steps.append({"t": _text(step.get("t"), 60), "d": _text(step.get("d"), 160)})
        if len(steps) < 2:
            slide["type"] = "bullets"
            slide["bullets"] = [s["t"] for s in steps] or ["..."]
            if slide["bullets"] == ["..."]:
                return None
        else:
            slide["steps"] = steps
    elif kind == "stats":
        stats = []
        for item in _list(raw.get("stats"))[:4]:
            if isinstance(item, dict) and _text(item.get("v"), 20) and _text(item.get("l"), 60):
                stats.append({"v": _text(item.get("v"), 20), "l": _text(item.get("l"), 60)})
        if len(stats) < 2:
            slide["type"] = "bullets"
            slide["bullets"] = [f"{s['v']} {s['l']}" for s in stats] or ["..."]
            if slide["bullets"] == ["..."]:
                return None
        else:
            slide["stats"] = stats
    elif kind == "quote":
        slide["quote"] = _text(raw.get("quote"), 240)
        slide["author"] = _text(raw.get("author"), 80)
        if not slide["quote"]:
            return None
        slide["title"] = slide["title"] or ""

    if not slide["title"] and kind not in ("quote",):
        slide["title"] = _text(raw.get("subtitle")) or f"Slide {index + 1}"
    slide["notes"] = _text(raw.get("notes"), 600) if cfg.get("notes", True) else ""
    return slide


def normalize_deck(payload: dict, cfg: dict) -> list[dict]:
    """Valide la réponse complète du modèle et garantit une ouverture et une conclusion."""
    raw_slides = payload.get("slides") if isinstance(payload, dict) else None
    if not isinstance(raw_slides, list):
        raise LLMError("The model did not return a slide list")
    slides = []
    for raw in raw_slides[:30]:
        slide = normalize_slide(raw, cfg, len(slides))
        if slide:
            slides.append(slide)
    if len(slides) < 3:
        raise LLMError("The model returned too few usable slides")

    lang = cfg.get("lang", "en")
    if slides[0]["type"] != "title":
        slides.insert(0, {"id": uuid.uuid4().hex[:10], "type": "title", "title": slides[0]["title"],
                          "kicker": "", "subtitle": "", "notes": ""})
    if slides[-1]["type"] != "closing":
        slides.append({"id": uuid.uuid4().hex[:10], "type": "closing", "title": LANGS[lang]["thanks"],
                       "subtitle": LANGS[lang]["questions"], "notes": ""})
    return slides[: max(5, min(30, int(cfg.get("slides", 10))))]


def describe_image(data: bytes) -> str:
    """Qwen3-VL décrit une image (graphique, schéma, photo) pour la présenter. Lève LLMError si indisponible."""
    if not config.LLM_ENABLED:
        raise LLMError("Local model disabled")
    message = {
        "role": "user",
        "content": (
            "Describe this image for a presentation in at most 5 short lines: the type of visual, "
            "axis labels, the values or trends shown, and the key message. Be factual. "
            "Write in the language of any text in the image."
        ),
        "images": [base64.b64encode(data).decode("ascii")],
    }
    return _chat([message], model=config.OLLAMA_VISION_MODEL, json_mode=False,
                 options={"temperature": 0.2, "num_ctx": 4096}).strip()[:1200]


def _focus_source(cfg: dict, source_text: str) -> str:
    """Si la source est trop longue, garde les passages les plus proches du sujet (BGE-M3), sinon la source telle quelle."""
    if len(source_text.strip()) <= SOURCE_LIMIT:
        return source_text
    query = (cfg.get("title") or cfg.get("text") or "").strip()[:500]
    try:
        return rag.select(source_text, query, SOURCE_LIMIT)
    except rag.EmbedError:
        return source_text  # build_messages tronquera au même niveau


def generate_slides(cfg: dict, source_text: str = "") -> list[dict]:
    """Appelle le modèle local et renvoie les slides normalisées. Lève LLMError en cas d'échec."""
    if not config.LLM_ENABLED:
        raise LLMError("Local model disabled")
    content = _chat(build_messages(cfg, _focus_source(cfg, source_text)))
    try:
        payload = json.loads(content)
    except (TypeError, ValueError) as exc:
        raise LLMError("The model did not return valid JSON") from exc
    return normalize_deck(payload, cfg)


ASSIST_PROMPT = (
    "You are a friendly presentation coach helping the author prepare a presentation. "
    "Ask one focused question at a time about the audience, objective, timing, key data, examples or weak points. "
    "Once you have enough context, give short, concrete suggestions. Keep replies under 120 words. "
    "Reply in the language the author writes in, and never output JSON or code. "
    "Write plain text only: no Markdown, no bold markers (**), no headings, no bullet symbols. "
    "Use short sentences, one per line at most."
)

REWRITE_PROMPT = (
    "You rewrite one slide of a presentation following the author's instruction. "
    "Reply with one JSON object describing the slide with the same \"type\" as the original slide, "
    "using the same fields (title, bullets, subtitle, notes, chart, left, right, steps, stats, quote, author) "
    "as needed for that type. Keep bullets short (at most 15 words each). No markdown."
)


def assist_reply(title: str, lang: str, outline: str, messages: list[dict]) -> str:
    """Réponse du coach de présentation. Lève LLMError si Ollama est indisponible."""
    if not config.LLM_ENABLED:
        raise LLMError("Local model disabled")
    context = (
        f"{ASSIST_PROMPT}\nPresentation title: {title or 'untitled'}. "
        f"The slides are written in {LANG_NAMES.get(lang, 'English')}, but answer in the language of the author's last message.\n"
        f"Current outline:\n{outline or '(empty)'}"
    )
    chat = [{"role": "system", "content": context}] + [{"role": m["role"], "content": m["content"]} for m in messages]
    return _chat(chat, json_mode=False, options={"temperature": 0.5, "num_ctx": 8192}).strip()[:2000]


def rewrite_slide(slide: dict, instruction: str, lang: str) -> dict:
    """Réécrit une slide selon la consigne. Renvoie une slide normalisée du même type (id non garanti)."""
    if not config.LLM_ENABLED:
        raise LLMError("Local model disabled")
    kind = slide.get("type") if slide.get("type") in SLIDE_TYPES else "bullets"
    original = json.dumps({k: v for k, v in slide.items() if k not in ("id",)}, ensure_ascii=False)[:4000]
    messages = [
        {"role": "system", "content": REWRITE_PROMPT},
        {"role": "user", "content": (
            f"Language of every text field: {LANG_NAMES.get(lang, 'English')}.\n"
            f"Slide type: {kind}.\nOriginal slide: {original}\nInstruction: {instruction}"
        )},
    ]
    content = _chat(messages)
    try:
        payload = json.loads(content)
    except (TypeError, ValueError) as exc:
        raise LLMError("The model did not return valid JSON") from exc
    if not isinstance(payload, dict):
        raise LLMError("The model did not return a slide")
    payload["type"] = kind
    cfg = {"lang": lang, "charts": True, "notes": True}
    result = normalize_slide(payload, cfg, 0)
    if result is None:
        raise LLMError("The rewritten slide is empty")
    return result
