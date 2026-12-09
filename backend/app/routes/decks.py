"""Présentations : génération, liste, édition, duplication, régénération de slide et export."""
import json
import re
import subprocess
import uuid
from typing import Literal
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, Response

from ..content import LANGS, regenerate_slide, uid
from ..deps import current_user, get_db, now
from ..exporter import ExportError, build_pdf, build_pptx
from ..schemas import DeckUpdate, GenerateConfig
from ..services import add_notification, create_deck_row, deck_out, generate_with_engine
from ..templates_data import TEMPLATES

router = APIRouter(prefix="/decks", tags=["decks"])
TEMPLATE_IDS = {t["id"] for t in TEMPLATES}
MEDIA = {
    "pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "pdf": "application/pdf",
}


def _owned(db, user, deck_id: str):
    row = db.execute("SELECT * FROM decks WHERE id = ? AND user_id = ?", (deck_id, user["id"])).fetchone()
    if row is None:
        raise HTTPException(404, "Presentation not found")
    return row


def _access(db, user, deck_id: str, edit: bool = False):
    """Propriétaire, éditeur (modification) ou lecteur (consultation). Sinon 404."""
    row = db.execute("SELECT * FROM decks WHERE id = ?", (deck_id,)).fetchone()
    if row is None:
        raise HTTPException(404, "Presentation not found")
    if row["user_id"] == user["id"]:
        return row
    member = db.execute("SELECT role FROM deck_members WHERE deck_id = ? AND user_id = ?",
                        (deck_id, user["id"])).fetchone()
    if member is None:
        raise HTTPException(404, "Presentation not found")
    if edit and member["role"] != "editor":
        raise HTTPException(403, "You have read-only access to this presentation")
    return row


@router.get("")
def list_decks(q: str = "", status: str | None = None, lang: str | None = None,
               user=Depends(current_user), db=Depends(get_db)):
    sql = ("SELECT * FROM decks WHERE (user_id = ? "
           "OR id IN (SELECT deck_id FROM deck_members WHERE user_id = ?))")
    params: list = [user["id"], user["id"]]
    if q.strip():
        sql += " AND title LIKE ?"
        params.append(f"%{q.strip()}%")
    if status in ("Completed", "Draft"):
        sql += " AND status = ?"
        params.append(status)
    if lang in ("en", "fr", "ar"):
        sql += " AND lang = ?"
        params.append(lang)
    sql += " ORDER BY updated_at DESC"
    return [deck_out(r) for r in db.execute(sql, params).fetchall()]


@router.post("/generate", status_code=201)
def generate(body: GenerateConfig, user=Depends(current_user), db=Depends(get_db)):
    cfg = body.model_dump()
    slides, engine = generate_with_engine(cfg)
    if not cfg["title"].strip() and slides and slides[0]["type"] == "title":
        cfg["title"] = slides[0]["title"]  # titre proposé par le modèle
    deck_id = create_deck_row(db, user["id"], cfg, slides)
    row = db.execute("SELECT * FROM decks WHERE id = ?", (deck_id,)).fetchone()
    add_notification(db, user["id"], f"Presentation « {row['title']} » generated", "check")
    db.commit()
    return {**deck_out(row), "engine": engine}


@router.post("/blank", status_code=201)
def blank_deck(user=Depends(current_user), db=Depends(get_db)):
    """Présentation vide : une slide de titre et une slide de conclusion, dans la langue de l'utilisateur."""
    settings = json.loads(user["settings"] or "{}")
    lang = settings.get("defLang", "en")
    labels = LANGS.get(lang, LANGS["en"])
    slides = [
        {"id": uid(), "type": "title", "title": labels["untitled"], "kicker": "", "subtitle": "", "notes": ""},
        {"id": uid(), "type": "closing", "title": labels["thanks"], "subtitle": "", "notes": ""},
    ]
    deck_id = create_deck_row(db, user["id"], {"title": "", "lang": lang, "template": "corporate"}, slides)
    db.commit()
    row = db.execute("SELECT * FROM decks WHERE id = ?", (deck_id,)).fetchone()
    return deck_out(row)


@router.get("/{deck_id}")
def get_deck(deck_id: str, user=Depends(current_user), db=Depends(get_db)):
    return deck_out(_access(db, user, deck_id))


@router.patch("/{deck_id}")
def update_deck(deck_id: str, body: DeckUpdate, user=Depends(current_user), db=Depends(get_db)):
    _access(db, user, deck_id, edit=True)
    changes = body.model_dump(exclude_none=True)
    if "template" in changes and changes["template"] not in TEMPLATE_IDS:
        raise HTTPException(422, "Unknown template")
    if "slides" in changes:
        changes["slides"] = json.dumps(changes["slides"], ensure_ascii=False)
    changes["updated_at"] = now()
    assignments = ", ".join(f"{key} = ?" for key in changes)  # clés = champs du schéma
    db.execute(f"UPDATE decks SET {assignments} WHERE id = ?", (*changes.values(), deck_id))
    db.commit()
    return deck_out(_access(db, user, deck_id))


@router.delete("/{deck_id}")
def delete_deck(deck_id: str, user=Depends(current_user), db=Depends(get_db)):
    _owned(db, user, deck_id)
    db.execute("DELETE FROM decks WHERE id = ?", (deck_id,))
    db.commit()
    return {"ok": True}


@router.post("/{deck_id}/duplicate", status_code=201)
def duplicate_deck(deck_id: str, user=Depends(current_user), db=Depends(get_db)):
    row = _owned(db, user, deck_id)
    cfg = {
        "title": f"{row['title']} (copy)", "lang": row["lang"], "template": row["template"],
        "style": row["style"], "audience": row["audience"], "objective": row["objective"],
        "files": json.loads(row["source_files"]),
    }
    new_id = create_deck_row(db, user["id"], cfg, json.loads(row["slides"]), status=row["status"])
    db.commit()
    return deck_out(_owned(db, user, new_id))


@router.post("/{deck_id}/slides/{index}/regenerate")
def regenerate_one_slide(deck_id: str, index: int, user=Depends(current_user), db=Depends(get_db)):
    row = _owned(db, user, deck_id)
    deck = deck_out(row)
    if not 0 <= index < len(deck["slides"]):
        raise HTTPException(404, "Slide not found")
    deck["slides"][index] = regenerate_slide(deck, index)
    db.execute("UPDATE decks SET slides = ?, updated_at = ? WHERE id = ?",
               (json.dumps(deck["slides"], ensure_ascii=False), now(), deck_id))
    db.commit()
    return deck_out(_owned(db, user, deck_id))


@router.get("/{deck_id}/export/{fmt}")
def export_deck(deck_id: str, fmt: Literal["pptx", "pdf"], user=Depends(current_user), db=Depends(get_db)):
    row = _owned(db, user, deck_id)
    deck = deck_out(row)
    try:
        data = build_pptx(deck) if fmt == "pptx" else build_pdf(deck)
    except ExportError as exc:
        raise HTTPException(503, str(exc))
    except (subprocess.SubprocessError, OSError):
        raise HTTPException(500, "PDF conversion failed")
    db.execute("UPDATE decks SET exports = exports + 1 WHERE id = ?", (deck_id,))
    db.execute("INSERT INTO export_events(id, user_id, deck_id, fmt, created_at) VALUES(?,?,?,?,?)",
               (uuid.uuid4().hex, user["id"], deck_id, fmt, now()))
    db.commit()
    base = re.sub(r"[^\w\- ]", "", row["title"], flags=re.UNICODE).strip()[:60] or "presentation"
    disposition = f'attachment; filename="presentation.{fmt}"; filename*=UTF-8\'\'{quote(base)}.{fmt}'
    return Response(content=data, media_type=MEDIA[fmt], headers={"Content-Disposition": disposition})
