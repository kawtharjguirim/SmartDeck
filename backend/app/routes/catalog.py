"""Catalogue public (modèles) et santé du service."""
from fastapi import APIRouter

from ..templates_data import TEMPLATES

router = APIRouter(tags=["catalog"])


@router.get("/health")
def health():
    return {"status": "ok"}


@router.get("/templates")
def list_templates():
    return TEMPLATES
