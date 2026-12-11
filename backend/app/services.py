"""Logique partagée : mise en forme des utilisateurs et des présentations, notifications."""
import json
import logging
import uuid

from . import config, llm
from .deps import now
from .content import generate_deck, LANGS

log = logging.getLogger("smartdeck")

DEFAULT_SETTINGS = {
    "defLang": "en", "defTpl": "corporate", "defSlides": 12,
    "n_email": True, "n_weekly": True, "n_updates": False, "n_sound": True, "customs": {},
}


def user_out(row) -> dict:
    settings = {**DEFAULT_SETTINGS, **json.loads(row["settings"] or "{}")}
    return {
        "id": row["id"], "name": row["name"], "email": row["email"], "role": row["role"],
        "org": row["org"], "bio": row["bio"], "avatar": row["avatar"], "provider": row["provider"],
        "googleConnected": bool(row["google_email"]), "googleEmail": row["google_email"] or "",
        "settings": settings, "plan": row["plan"] or "free",
    }


def deck_out(row, author: str = "SmartDeck AI") -> dict:
    return {
        "id": row["id"], "title": row["title"], "template": row["template"], "lang": row["lang"],
        "style": row["style"], "audience": row["audience"], "objective": row["objective"],
        "status": row["status"], "slides": json.loads(row["slides"]), "exports": row["exports"],
        "favorite": bool(row["favorite"]),
        "sourceFiles": json.loads(row["source_files"]), "created": row["created_at"] * 1000,
        "updated": row["updated_at"] * 1000, "author": author,
    }


def add_notification(db, user_id: str, text: str, icon: str = "bell", created_at: int | None = None) -> None:
    db.execute(
        "INSERT INTO notifications(id, user_id, text, icon, is_read, created_at) VALUES(?,?,?,?,0,?)",
        (uuid.uuid4().hex, user_id, text, icon, created_at or now()),
    )


def create_deck_row(db, user_id: str, cfg: dict, slides: list, *, status="Completed",
                    exports=0, created_at: int | None = None) -> str:
    lang = cfg.get("lang", "en")
    title = (cfg.get("title") or "").strip() or LANGS[lang]["untitled"]
    ts = created_at or now()
    deck_id = uuid.uuid4().hex[:12]
    db.execute(
        "INSERT INTO decks(id,user_id,title,template,lang,style,audience,objective,status,slides,"
        "exports,source_files,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        (deck_id, user_id, title, cfg.get("template", "corporate"), lang, cfg.get("style", "Professional"),
         cfg.get("audience", "Executives"), cfg.get("objective", "Inform"), status,
         json.dumps(slides, ensure_ascii=False), exports, json.dumps(cfg.get("files") or []), ts, ts),
    )
    return deck_id


def generate_for(cfg: dict) -> list:
    return generate_deck(cfg)


def generate_with_engine(cfg: dict) -> tuple[list, str]:
    """Génère avec le modèle local si disponible, sinon avec le générateur déterministe.

    Renvoie les slides et le moteur utilisé (« ollama:<modèle> » ou « template »).
    """
    engine = f"api:{config.LLM_MODEL}" if config.HOSTED_LLM else f"ollama:{config.OLLAMA_MODEL}"
    try:
        return llm.generate_slides(cfg, cfg.get("text") or ""), engine
    except llm.LLMError as exc:
        log.warning("AI generation failed, using the template engine: %s", exc)
        return generate_deck(cfg), "template"
