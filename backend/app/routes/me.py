"""Compte courant : profil, mot de passe, Google, paramètres et notifications."""
import json

from fastapi import APIRouter, Depends, HTTPException

from ..db import IntegrityError
from ..deps import current_user, get_db
from ..schemas import GoogleConnect, PasswordChange, ProfileUpdate, SettingsUpdate
from ..security import hash_password, verify_password
from ..services import DEFAULT_SETTINGS, user_out

router = APIRouter(prefix="/me", tags=["me"])


@router.get("")
def read_me(user=Depends(current_user)):
    return user_out(user)


@router.patch("")
def update_me(body: ProfileUpdate, user=Depends(current_user), db=Depends(get_db)):
    # Les clés proviennent uniquement des champs du schéma Pydantic (liste fermée).
    changes = body.model_dump(exclude_none=True)
    if "email" in changes:
        changes["email"] = changes["email"].lower()
    if changes:
        assignments = ", ".join(f"{key} = ?" for key in changes)
        try:
            db.execute(f"UPDATE users SET {assignments} WHERE id = ?", (*changes.values(), user["id"]))
        except IntegrityError:
            raise HTTPException(409, "This email is already used by another account")
        db.commit()
    row = db.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
    return user_out(row)


@router.post("/password")
def change_password(body: PasswordChange, user=Depends(current_user), db=Depends(get_db)):
    if not verify_password(body.current, user["password_hash"]):
        raise HTTPException(400, "Current password is incorrect")
    db.execute("UPDATE users SET password_hash = ? WHERE id = ?", (hash_password(body.new), user["id"]))
    db.commit()
    return {"ok": True}


@router.post("/google/connect")
def connect_google(body: GoogleConnect, user=Depends(current_user), db=Depends(get_db)):
    db.execute("UPDATE users SET google_email = ? WHERE id = ?", (body.email.lower(), user["id"]))
    db.commit()
    return user_out(db.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone())


@router.post("/google/disconnect")
def disconnect_google(user=Depends(current_user), db=Depends(get_db)):
    db.execute("UPDATE users SET google_email = NULL WHERE id = ?", (user["id"],))
    db.commit()
    return user_out(db.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone())


@router.get("/settings")
def read_settings(user=Depends(current_user)):
    return user_out(user)["settings"]


@router.patch("/settings")
def update_settings(body: SettingsUpdate, user=Depends(current_user), db=Depends(get_db)):
    settings = {**DEFAULT_SETTINGS, **json.loads(user["settings"] or "{}")}
    settings.update(body.model_dump(exclude_none=True))
    db.execute("UPDATE users SET settings = ? WHERE id = ?",
               (json.dumps(settings, ensure_ascii=False), user["id"]))
    db.commit()
    return settings


@router.get("/notifications")
def list_notifications(user=Depends(current_user), db=Depends(get_db)):
    rows = db.execute(
        "SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50", (user["id"],)
    ).fetchall()
    return [
        {"id": r["id"], "text": r["text"], "icon": r["icon"], "read": bool(r["is_read"]),
         "created": r["created_at"] * 1000}
        for r in rows
    ]


@router.post("/notifications/read-all")
def read_all_notifications(user=Depends(current_user), db=Depends(get_db)):
    db.execute("UPDATE notifications SET is_read = 1 WHERE user_id = ?", (user["id"],))
    db.commit()
    return {"ok": True}
