"""Collaboration: email invitations (viewer / editor) and public share links."""
import secrets
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field

from ..deps import current_user, get_db, now
from ..services import add_notification, deck_out
from ..templates_data import get_template
from .decks import _access, _owned

router = APIRouter(tags=["sharing"])


class MemberIn(BaseModel):
    email: str = Field(min_length=3, max_length=200)
    role: Literal["viewer", "editor"] = "viewer"


def _member_out(row) -> dict:
    return {"userId": row["user_id"], "name": row["name"], "email": row["email"], "role": row["role"]}


@router.get("/decks/{deck_id}/members")
def list_members(deck_id: str, user=Depends(current_user), db=Depends(get_db)):
    _access(db, user, deck_id)
    rows = db.execute(
        "SELECT m.user_id, m.role, u.name, u.email FROM deck_members m "
        "JOIN users u ON u.id = m.user_id WHERE m.deck_id = ? ORDER BY m.created_at",
        (deck_id,),
    ).fetchall()
    return {"members": [_member_out(r) for r in rows]}


@router.post("/decks/{deck_id}/members", status_code=201)
def add_member(deck_id: str, body: MemberIn, user=Depends(current_user), db=Depends(get_db)):
    deck = _owned(db, user, deck_id)
    email = body.email.strip().lower()
    target = db.execute("SELECT id, name, email FROM users WHERE email = ?", (email,)).fetchone()
    if target is None:
        raise HTTPException(404, "No SmartDeck account uses this email")
    if target["id"] == user["id"]:
        raise HTTPException(400, "You already own this presentation")
    stamp = now()
    db.execute(
        "INSERT INTO deck_members(deck_id, user_id, role, created_at) VALUES(?,?,?,?) "
        "ON CONFLICT(deck_id, user_id) DO UPDATE SET role = excluded.role",
        (deck_id, target["id"], body.role, stamp),
    )
    role_label = "editor" if body.role == "editor" else "viewer"
    add_notification(db, target["id"],
                     f"{user['name']} invited you as {role_label} on \"{deck['title']}\"", "bell", stamp)
    db.commit()
    row = db.execute(
        "SELECT m.user_id, m.role, u.name, u.email FROM deck_members m "
        "JOIN users u ON u.id = m.user_id WHERE m.deck_id = ? AND m.user_id = ?",
        (deck_id, target["id"]),
    ).fetchone()
    return _member_out(row)


@router.delete("/decks/{deck_id}/members/{member_id}", status_code=204)
def remove_member(deck_id: str, member_id: str, user=Depends(current_user), db=Depends(get_db)):
    _owned(db, user, deck_id)
    db.execute("DELETE FROM deck_members WHERE deck_id = ? AND user_id = ?", (deck_id, member_id))
    db.commit()
    return Response(status_code=204)


@router.get("/decks/{deck_id}/link")
def get_link(deck_id: str, user=Depends(current_user), db=Depends(get_db)):
    _owned(db, user, deck_id)
    row = db.execute("SELECT token FROM deck_links WHERE deck_id = ?", (deck_id,)).fetchone()
    return {"token": row["token"] if row else None}


@router.post("/decks/{deck_id}/link")
def create_link(deck_id: str, user=Depends(current_user), db=Depends(get_db)):
    _owned(db, user, deck_id)
    row = db.execute("SELECT token FROM deck_links WHERE deck_id = ?", (deck_id,)).fetchone()
    if row:
        return {"token": row["token"]}
    token = secrets.token_urlsafe(24)
    db.execute("INSERT INTO deck_links(deck_id, token, created_at) VALUES(?,?,?)", (deck_id, token, now()))
    db.commit()
    return {"token": token}


@router.delete("/decks/{deck_id}/link", status_code=204)
def revoke_link(deck_id: str, user=Depends(current_user), db=Depends(get_db)):
    _owned(db, user, deck_id)
    db.execute("DELETE FROM deck_links WHERE deck_id = ?", (deck_id,))
    db.commit()
    return Response(status_code=204)


@router.get("/shared/{token}")
def shared_deck(token: str, db=Depends(get_db)):
    """Public read-only access through a share link (no login)."""
    row = db.execute(
        "SELECT d.*, u.name AS owner_name FROM deck_links l "
        "JOIN decks d ON d.id = l.deck_id JOIN users u ON u.id = d.user_id WHERE l.token = ?",
        (token,),
    ).fetchone()
    if row is None:
        raise HTTPException(404, "Share link not found or revoked")
    out = deck_out(row, author=row["owner_name"])
    out["templateData"] = get_template(row["template"])
    return out
