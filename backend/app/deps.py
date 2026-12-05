"""Dépendances FastAPI : connexion SQLite par requête et utilisateur courant."""
import time

from fastapi import Depends, Header, HTTPException

from .db import connect


def now() -> int:
    return int(time.time())


def get_db():
    conn = connect()
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def bearer_token(authorization: str | None = Header(default=None)) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Not authenticated")
    return authorization.split(" ", 1)[1].strip()


def current_user(token: str = Depends(bearer_token), db=Depends(get_db)):
    row = db.execute(
        "SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id "
        "WHERE s.token = ? AND s.expires_at > ?",
        (token, now()),
    ).fetchone()
    if row is None:
        raise HTTPException(401, "Session expired, please log in again")
    return row
