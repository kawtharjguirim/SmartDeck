"""Authentification : inscription, connexion, Google (réel si configuré, sinon démonstration), mot de passe oublié, déconnexion."""
import secrets
import uuid

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import RedirectResponse

from .. import config, google_oauth
from ..db import IntegrityError
from ..deps import bearer_token, get_db, now
from ..schemas import Forgot, GoogleLogin, GoogleTicket, Login, SignUp
from ..security import hash_password, new_token, verify_password
from ..services import user_out

router = APIRouter(prefix="/auth", tags=["auth"])


def open_session(db, user_id: str, remember: bool = True) -> str:
    ttl = config.SESSION_TTL_SECONDS if remember else config.SESSION_TTL_SHORT_SECONDS
    db.execute("DELETE FROM sessions WHERE expires_at <= ?", (now(),))
    token = new_token()
    db.execute("INSERT INTO sessions(token, user_id, expires_at) VALUES(?,?,?)", (token, user_id, now() + ttl))
    return token


def _auth_payload(db, user_id: str, remember: bool = True) -> dict:
    token = open_session(db, user_id, remember)
    db.commit()
    row = db.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    return {"token": token, "user": user_out(row)}


@router.post("/signup", status_code=201)
def signup(body: SignUp, db=Depends(get_db)):
    email = body.email.lower()
    if db.execute("SELECT 1 FROM users WHERE email = ?", (email,)).fetchone():
        raise HTTPException(409, "An account with this email already exists")
    user_id = uuid.uuid4().hex
    db.execute(
        "INSERT INTO users(id, name, email, password_hash, provider, created_at) VALUES(?,?,?,?,?,?)",
        (user_id, body.name.strip(), email, hash_password(body.password), "email", now()),
    )
    return _auth_payload(db, user_id)


@router.post("/login")
def login(body: Login, db=Depends(get_db)):
    row = db.execute("SELECT * FROM users WHERE email = ?", (body.email.lower(),)).fetchone()
    if row is None or not verify_password(body.password, row["password_hash"]):
        raise HTTPException(401, "Invalid email or password")
    return _auth_payload(db, row["id"], body.remember)


@router.post("/google")
def google_login(body: GoogleLogin, db=Depends(get_db)):
    """Connexion Google simulée : crée le compte s'il n'existe pas."""
    email = body.email.lower()
    row = db.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
    if row is None:
        user_id = uuid.uuid4().hex
        db.execute(
            "INSERT INTO users(id, name, email, provider, google_email, created_at) VALUES(?,?,?,?,?,?)",
            (user_id, body.name.strip(), email, "google", email, now()),
        )
    else:
        user_id = row["id"]
    return _auth_payload(db, user_id)


OAUTH_COOKIE = "smartdeck_oauth_state"
OAUTH_PATH = "/api/auth/google"


def _google_user_id(db, email: str, name: str) -> str:
    """Retrouve le compte de cette adresse ou le crée ; rattache l'adresse Google au compte."""
    row = db.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
    if row is not None:
        db.execute("UPDATE users SET google_email = COALESCE(google_email, ?) WHERE id = ?", (email, row["id"]))
        return row["id"]
    user_id = uuid.uuid4().hex
    try:
        db.execute(
            "INSERT INTO users(id, name, email, provider, google_email, created_at) VALUES(?,?,?,?,?,?)",
            (user_id, name, email, "google", email, now()),
        )
    except IntegrityError:  # adresse créée entre-temps par une autre requête
        return db.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()["id"]
    return user_id


@router.get("/google/config")
def google_config():
    """Indique au front si la connexion Google réelle est configurée sur ce serveur."""
    return {"enabled": config.GOOGLE_ENABLED}


@router.get("/google/start")
def google_start(db=Depends(get_db)):
    """Redirige vers Google. L'état est aussi placé dans un cookie HttpOnly : le retour doit venir du même navigateur."""
    if not config.GOOGLE_ENABLED:
        return RedirectResponse(f"{config.FRONTEND_URL}/login?error=google_demo_only", status_code=303)
    state = secrets.token_urlsafe(24)
    db.execute("DELETE FROM oauth_states WHERE expires_at <= ?", (now(),))
    db.execute("INSERT INTO oauth_states(state, expires_at) VALUES(?,?)", (state, now() + config.OAUTH_STATE_TTL_SECONDS))
    db.commit()
    response = RedirectResponse(google_oauth.authorization_url(state), status_code=303)
    response.set_cookie(
        OAUTH_COOKIE,
        state,
        max_age=config.OAUTH_STATE_TTL_SECONDS,
        httponly=True,
        samesite="lax",  # le retour de Google est une navigation de premier niveau, le cookie est donc envoyé
        secure=config.GOOGLE_REDIRECT_URI.startswith("https://"),
        path=OAUTH_PATH,
    )
    return response


@router.get("/google/callback")
def google_callback(
    request: Request,
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
    db=Depends(get_db),
):
    """Retour de Google : vérifie l'état et le navigateur, lit le profil, puis renvoie un ticket au front."""

    def back(reason: str) -> RedirectResponse:
        response = RedirectResponse(f"{config.FRONTEND_URL}/login?error={reason}", status_code=303)
        response.delete_cookie(OAUTH_COOKIE, path=OAUTH_PATH)
        return response

    if not config.GOOGLE_ENABLED:
        return back("google_demo_only")
    if error or not code or not state:
        return back("google_cancelled")

    # Le cookie doit correspondre à l'état : sinon la connexion n'a pas été lancée dans ce navigateur.
    cookie_state = request.cookies.get(OAUTH_COOKIE, "")
    if not cookie_state or not secrets.compare_digest(cookie_state, state):
        return back("google_invalid")

    row = db.execute("SELECT expires_at FROM oauth_states WHERE state = ?", (state,)).fetchone()
    db.execute("DELETE FROM oauth_states WHERE state = ?", (state,))
    db.commit()
    if row is None or row["expires_at"] <= now():
        return back("google_expired")

    try:
        profile = google_oauth.fetch_profile(code)
    except google_oauth.GoogleError:
        return back("google_failed")

    user_id = _google_user_id(db, profile["email"], profile["name"])
    token = open_session(db, user_id, remember=True)
    ticket = secrets.token_urlsafe(32)
    db.execute("DELETE FROM oauth_tickets WHERE expires_at <= ?", (now(),))
    db.execute(
        "INSERT INTO oauth_tickets(ticket, user_id, token, expires_at) VALUES(?,?,?,?)",
        (ticket, user_id, token, now() + config.OAUTH_TICKET_TTL_SECONDS),
    )
    db.commit()
    response = RedirectResponse(f"{config.FRONTEND_URL}/login?google_ticket={ticket}", status_code=303)
    response.delete_cookie(OAUTH_COOKIE, path=OAUTH_PATH)
    return response


@router.post("/google/exchange")
def google_exchange(body: GoogleTicket, db=Depends(get_db)):
    """Échange le ticket à usage unique contre la session (le jeton n'apparaît jamais dans une URL)."""
    row = db.execute("SELECT user_id, token, expires_at FROM oauth_tickets WHERE ticket = ?", (body.ticket,)).fetchone()
    db.execute("DELETE FROM oauth_tickets WHERE ticket = ?", (body.ticket,))
    db.commit()
    if row is None or row["expires_at"] <= now():
        raise HTTPException(400, "This Google sign-in has expired. Please try again.")
    user = db.execute("SELECT * FROM users WHERE id = ?", (row["user_id"],)).fetchone()
    return {"token": row["token"], "user": user_out(user)}


@router.post("/forgot")
def forgot(body: Forgot):
    # Pas d'envoi d'e-mail dans ce prototype : aucun lien n'est envoyé, le message le dit franchement.
    return {"ok": True, "message": "Password reset e-mails are not active in this prototype yet. Ask the team to reset your password."}


@router.post("/logout")
def logout(token: str = Depends(bearer_token), db=Depends(get_db)):
    db.execute("DELETE FROM sessions WHERE token = ?", (token,))
    db.commit()
    return {"ok": True}
