"""Schémas d'entrée (validation Pydantic)."""
from typing import Any, Literal

from pydantic import BaseModel, Field

EMAIL = r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$"
Lang = Literal["en", "fr", "ar"]


class SignUp(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: str = Field(pattern=EMAIL)
    password: str = Field(min_length=8, max_length=128)


class Login(BaseModel):
    email: str = Field(pattern=EMAIL)
    password: str = Field(min_length=1, max_length=128)
    remember: bool = True


class GoogleLogin(BaseModel):
    """Connexion Google simulée. En production : vérifier l'ID token Google côté serveur."""
    name: str = Field(min_length=2, max_length=80)
    email: str = Field(pattern=EMAIL)


class GoogleTicket(BaseModel):
    """Ticket à usage unique renvoyé par le retour de Google, échangé contre une session."""
    ticket: str = Field(min_length=20, max_length=200)


class Forgot(BaseModel):
    email: str = Field(pattern=EMAIL)


class ProfileUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=80)
    email: str | None = Field(default=None, pattern=EMAIL)
    role: str | None = Field(default=None, max_length=80)
    org: str | None = Field(default=None, max_length=80)
    bio: str | None = Field(default=None, max_length=400)
    avatar: str | None = Field(default=None, max_length=400_000)


class PasswordChange(BaseModel):
    current: str = Field(min_length=1, max_length=128)
    new: str = Field(min_length=8, max_length=128)


class GoogleConnect(BaseModel):
    email: str = Field(pattern=EMAIL)


class SettingsUpdate(BaseModel):
    defLang: Lang | None = None
    defTpl: str | None = Field(default=None, max_length=40)
    defSlides: int | None = Field(default=None, ge=5, le=30)
    n_email: bool | None = None
    n_weekly: bool | None = None
    n_updates: bool | None = None
    n_sound: bool | None = None
    customs: dict[str, dict[str, str]] | None = None


class GenerateConfig(BaseModel):
    title: str = Field(default="", max_length=120)
    lang: Lang = "en"
    template: str = Field(default="corporate", max_length=40)
    slides: int = Field(default=10, ge=5, le=30)
    style: str = Field(default="Professional", max_length=40)
    audience: str = Field(default="Executives", max_length=40)
    objective: str = Field(default="Inform", max_length=40)
    notes: bool = True
    charts: bool = True
    files: list[str] = Field(default_factory=list, max_length=10)
    text: str = Field(default="", max_length=20_000)


class DeckUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=120)
    template: str | None = Field(default=None, max_length=40)
    lang: Lang | None = None
    audience: str | None = Field(default=None, max_length=40)
    objective: str | None = Field(default=None, max_length=40)
    status: Literal["Completed", "Draft"] | None = None
    favorite: bool | None = None
    slides: list[dict[str, Any]] | None = Field(default=None, min_length=1, max_length=30)
