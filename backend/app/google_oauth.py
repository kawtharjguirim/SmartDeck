"""Connexion Google : code d'autorisation OpenID Connect, sans bibliothèque supplémentaire (httpx)."""
from urllib.parse import urlencode

import httpx

from . import config

AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"
USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo"


class GoogleError(Exception):
    """Échec de la connexion Google, avec un message lisible pour l'utilisateur."""


def authorization_url(state: str) -> str:
    params = {
        "client_id": config.GOOGLE_CLIENT_ID,
        "redirect_uri": config.GOOGLE_REDIRECT_URI,
        "response_type": "code",
        "scope": "openid email profile",
        "state": state,
        "prompt": "select_account",
    }
    return f"{AUTH_URL}?{urlencode(params)}"


def fetch_profile(code: str) -> dict:
    """Échange le code contre un jeton d'accès, puis lit le profil vérifié de l'utilisateur."""
    try:
        with httpx.Client(timeout=10) as client:
            token = client.post(
                TOKEN_URL,
                data={
                    "code": code,
                    "client_id": config.GOOGLE_CLIENT_ID,
                    "client_secret": config.GOOGLE_CLIENT_SECRET,
                    "redirect_uri": config.GOOGLE_REDIRECT_URI,
                    "grant_type": "authorization_code",
                },
            )
            if token.status_code != 200:
                raise GoogleError("Google did not accept this sign-in. Please try again.")
            access_token = token.json().get("access_token")
            info = client.get(USERINFO_URL, headers={"Authorization": f"Bearer {access_token}"})
    except httpx.HTTPError as exc:
        raise GoogleError("Could not reach Google. Please try again.") from exc
    except ValueError as exc:  # réponse non JSON
        raise GoogleError("Google returned an unexpected response.") from exc

    if info.status_code != 200:
        raise GoogleError("Could not read your Google profile. Please try again.")
    data = info.json()
    email = (data.get("email") or "").strip().lower()
    if not email or data.get("email_verified") is not True:
        raise GoogleError("Your Google email address is not verified.")
    name = (data.get("name") or email.split("@")[0]).strip()[:80] or "Google user"
    return {"email": email, "name": name}
