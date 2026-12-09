"""Configuration du backend, lue depuis les variables d'environnement."""
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


def load_dotenv(path: Path) -> None:
    """Charge un fichier .env (lignes CLE=valeur). Les variables déjà définies dans le terminal gardent priorité."""
    if not path.is_file():
        return
    for raw in path.read_text(encoding="utf-8-sig").splitlines():  # utf-8-sig : Notepad ajoute parfois un BOM
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


load_dotenv(BASE_DIR / ".env")
DB_PATH = os.environ.get("SMARTDECK_DB", str(BASE_DIR / "data" / "smartdeck.db"))
CORS_ORIGINS = [o.strip() for o in os.environ.get("SMARTDECK_CORS", "http://localhost:3000").split(",") if o.strip()]
SEED_DEMO = os.environ.get("SMARTDECK_SEED_DEMO", "1") == "1"
SESSION_TTL_SECONDS = 30 * 24 * 3600      # « Se souvenir de moi »
SESSION_TTL_SHORT_SECONDS = 24 * 3600     # sans « Se souvenir de moi »
SOFFICE_BIN = os.environ.get("SOFFICE_BIN", "soffice")  # LibreOffice, pour l'export PDF

# Connexion Google (OpenID Connect). Sans identifiants, la connexion Google reste en mode démonstration.
GOOGLE_CLIENT_ID = os.environ.get("GOOGLE_CLIENT_ID", "")
GOOGLE_CLIENT_SECRET = os.environ.get("GOOGLE_CLIENT_SECRET", "")
GOOGLE_REDIRECT_URI = os.environ.get("GOOGLE_REDIRECT_URI", "http://localhost:8000/api/auth/google/callback")
GOOGLE_ENABLED = bool(GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET)
FRONTEND_URL = os.environ.get("SMARTDECK_FRONTEND_URL", "http://localhost:3000").rstrip("/")
OAUTH_STATE_TTL_SECONDS = 600     # délai entre le clic et le retour de Google
OAUTH_TICKET_TTL_SECONDS = 120    # délai entre le retour de Google et l'échange du ticket

# Génération par modèle local (Ollama). Si Ollama ne répond pas, le générateur déterministe prend le relais.
LLM_ENABLED = os.environ.get("SMARTDECK_LLM", "1") == "1"
OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://localhost:11434").rstrip("/")
OLLAMA_MODEL = os.environ.get("OLLAMA_MODEL", "qwen3:8b")                 # rédaction des slides
OLLAMA_VISION_MODEL = os.environ.get("OLLAMA_VISION_MODEL", "qwen3-vl:8b")  # analyse des images et graphiques
OLLAMA_EMBED_MODEL = os.environ.get("OLLAMA_EMBED_MODEL", "bge-m3")        # recherche sémantique (RAG)
OLLAMA_TIMEOUT = float(os.environ.get("OLLAMA_TIMEOUT", "600"))  # le premier chargement d'un modèle 8B peut dépasser 4 min sur CPU
OCR_LANG = os.environ.get("SMARTDECK_OCR_LANG", "fr")  # langue PaddleOCR (en, fr, ar…)
MAX_UPLOAD_BYTES = 5 * 1024 * 1024

# Abonnement Pro (Stripe Checkout, mode test par défaut). Sans clé, la facturation reste désactivée.
STRIPE_SECRET_KEY = os.environ.get("STRIPE_SECRET_KEY", "")
STRIPE_WEBHOOK_SECRET = os.environ.get("STRIPE_WEBHOOK_SECRET", "")
PRO_PRICE_CENTS = int(os.environ.get("PRO_PRICE_CENTS", "1200"))      # 12,00 USD par mois (page d'accueil)
PRO_ANNUAL_CENTS = int(os.environ.get("PRO_ANNUAL_CENTS", "10800"))  # 108,00 USD par an (9 $/mois, -25 %)
PRO_CURRENCY = os.environ.get("PRO_CURRENCY", "usd")
TEAM_PRICE_CENTS = int(os.environ.get("TEAM_PRICE_CENTS", "2900"))      # 29,00 USD par mois (page d'accueil)
TEAM_ANNUAL_CENTS = int(os.environ.get("TEAM_ANNUAL_CENTS", "27600"))  # 276,00 USD par an (23 $/mois, -25 %)
STRIPE_ENABLED = bool(STRIPE_SECRET_KEY)
