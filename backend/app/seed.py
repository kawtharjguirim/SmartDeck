"""Données de démonstration, créées une seule fois quand la base est vide."""
import uuid

from .db import connect
from .deps import now
from .security import hash_password
from .services import add_notification, create_deck_row, generate_for

DEMO_EMAIL = "demo@smartdeck.ai"
DEMO_PASSWORD = "password123"

SAMPLES = [
    {"title": "Q3 Growth Strategy", "lang": "en", "template": "corporate", "slides": 10,
     "style": "Professional", "audience": "Executives", "objective": "Persuade"},
    {"title": "Stratégie produit 2027", "lang": "fr", "template": "aurora", "slides": 8,
     "style": "Creative", "audience": "Investors", "objective": "Inform"},
    {"title": "Research roadmap", "lang": "en", "template": "research", "slides": 12,
     "style": "Academic", "audience": "Researchers", "objective": "Inform"},
]


def seed_demo() -> None:
    db = connect()
    try:
        if db.execute("SELECT COUNT(*) FROM users").fetchone()[0] > 0:
            return
        user_id = uuid.uuid4().hex
        db.execute(
            "INSERT INTO users(id, name, email, password_hash, provider, role, org, bio, created_at) "
            "VALUES(?,?,?,?,?,?,?,?,?)",
            (user_id, "Demo User", DEMO_EMAIL, hash_password(DEMO_PASSWORD), "email",
             "Product Designer", "SmartDeck", "Compte de démonstration", now()),
        )
        for i, cfg in enumerate(SAMPLES):
            create_deck_row(db, user_id, cfg, generate_for(cfg), created_at=now() - (i + 1) * 86400)
        add_notification(db, user_id, "Welcome to SmartDeck AI", "sparkles")
        db.commit()
    finally:
        db.close()
