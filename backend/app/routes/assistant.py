"""Assistant de préparation : chat avec le coach et réécriture d'une slide, sur le contenu envoyé par l'éditeur."""
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from .. import llm
from ..deps import current_user

router = APIRouter(prefix="/assistant", tags=["assistant"])
OUTLINE_LIMIT = 6000


class Message(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=1500)


class ChatBody(BaseModel):
    title: str = Field("", max_length=120)
    lang: Literal["en", "fr", "ar"] = "en"
    slides: list[dict] = Field(default_factory=list, max_length=30)
    messages: list[Message] = Field(min_length=1, max_length=20)


class RewriteBody(BaseModel):
    lang: Literal["en", "fr", "ar"] = "en"
    slide: dict
    instruction: str = Field(min_length=1, max_length=500)


def _outline(slides: list[dict]) -> str:
    """Plan compact de la présentation : type, titre et puces de chaque slide."""
    lines = []
    for i, s in enumerate(slides, 1):
        if not isinstance(s, dict):
            continue
        bullets = s.get("bullets") if isinstance(s.get("bullets"), list) else []
        text = " ; ".join(str(b)[:120] for b in bullets[:6])
        notes = str(s.get("notes") or "")[:150]
        lines.append(f"{i}. [{s.get('type', '?')}] {str(s.get('title', ''))[:120]}" + (f" — {text}" if text else "")
                     + (f" (notes: {notes})" if notes else ""))
    return "\n".join(lines)[:OUTLINE_LIMIT]


def _unavailable(exc: llm.LLMError) -> HTTPException:
    return HTTPException(503, f"Local assistant unavailable: {exc}")


@router.post("/chat")
def chat(body: ChatBody, user=Depends(current_user)):
    if body.messages[-1].role != "user":
        raise HTTPException(422, "The last message must come from the author")
    try:
        reply = llm.assist_reply(body.title, body.lang, _outline(body.slides), [m.model_dump() for m in body.messages])
    except llm.LLMError as exc:
        raise _unavailable(exc)
    return {"reply": reply}


@router.post("/rewrite")
def rewrite(body: RewriteBody, user=Depends(current_user)):
    try:
        slide = llm.rewrite_slide(body.slide, body.instruction, body.lang)
    except llm.LLMError as exc:
        raise _unavailable(exc)
    slide["id"] = str(body.slide.get("id") or slide["id"])  # l'éditeur garde l'identifiant de la slide
    return {"slide": slide}
