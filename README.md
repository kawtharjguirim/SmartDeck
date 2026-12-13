# =============================================================================
# SmartDeck AI - 
# =============================================================================
# How to use:
#   1. Copy this file to ".env" in the backend folder (backend/.env).
#   2. Replace every placeholder (the text in angle brackets) with your own value.
#   3. Never commit the real .env file, and never paste its secrets in chat.
#
# How it is read (backend/app/config.py):
#   - Lines are read as KEY=VALUE. Lines starting with "#" are ignored.
#   - Surrounding single or double quotes are removed.
#   - A variable already set in your terminal wins over this file.
#   - Variables not set here fall back to the default shown in the comment.
# =============================================================================


# -----------------------------------------------------------------------------
# 1. Database and general behaviour
# -----------------------------------------------------------------------------

# Path of the SQLite database file.
# Default: backend/data/smartdeck.db (created automatically on first run).
# SMARTDECK_DB=data/smartdeck.db

# Origins allowed by CORS, comma-separated. Must include the frontend URL.
# Default: http://localhost:3000
# SMARTDECK_CORS=http://localhost:3000

# Seed demo data on first start (1 = yes, 0 = no). Default: 1.
# SMARTDECK_SEED_DEMO=1

# Path or command of LibreOffice, used to export presentations to PDF.
# Default: soffice (must be on the PATH). Example on Windows:
# SOFFICE_BIN=C:/Program Files/LibreOffice/program/soffice.exe
# SOFFICE_BIN=soffice

# Note: the upload limit is fixed in code at 5 MB per file (MAX_UPLOAD_BYTES).
#       Session lifetimes are also fixed in code: 30 days with "Remember me",
#       24 hours without.


# -----------------------------------------------------------------------------
# 2. Google sign-in (OpenID Connect)
# -----------------------------------------------------------------------------
# Without both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, Google sign-in runs
# in demonstration mode.
# Create the OAuth client in Google Cloud Console (APIs & Services > Credentials).

# OAuth client ID, looks like: 1234567890-abc.apps.googleusercontent.com
# GOOGLE_CLIENT_ID=<your-client-id>.apps.googleusercontent.com

# OAuth client secret. Keep it private.
# GOOGLE_CLIENT_SECRET=<your-google-client-secret>

# Callback URL registered in the Google console. Must match exactly.
# Default: http://localhost:8000/api/auth/google/callback
# GOOGLE_REDIRECT_URI=http://localhost:8000/api/auth/google/callback

# Where the user is sent back after sign-in. Trailing slash is removed.
# Default: http://localhost:3000
# SMARTDECK_FRONTEND_URL=http://localhost:3000


# -----------------------------------------------------------------------------
# 3. Local AI models (Ollama)
# -----------------------------------------------------------------------------
# Presentations are written by a local model. If Ollama is not reachable, the
# built-in deterministic generator takes over, so the app keeps working.

# Turn the AI generation on (1) or off (0). Default: 1.
# SMARTDECK_LLM=1

# Ollama server address. Default: http://localhost:11434
# OLLAMA_URL=http://localhost:11434

# Model that writes the slides. Default: qwen3:8b
# Pull it first with: ollama pull qwen3:8b
# OLLAMA_MODEL=qwen3:8b

# Vision model for images and charts. Default: qwen3-vl:8b
# OLLAMA_VISION_MODEL=qwen3-vl:8b

# Embedding model for semantic search (RAG). Default: bge-m3
# OLLAMA_EMBED_MODEL=bge-m3

# Timeout in seconds. The first load of an 8B model on CPU can exceed 4 minutes.
# Default: 600
# OLLAMA_TIMEOUT=600

# OCR language for PaddleOCR (for example en, fr, ar). Default: fr
# SMARTDECK_OCR_LANG=fr


# -----------------------------------------------------------------------------
# 4. Stripe billing (Pro and Team plans)
# -----------------------------------------------------------------------------
# Use TEST mode keys while developing. Test keys start with "sk_test_".
# Without STRIPE_SECRET_KEY, billing stays disabled.

# Secret API key from Stripe Dashboard > Developers > API keys.
# STRIPE_SECRET_KEY=sk_test_<your-test-secret-key>

# Signing secret of the webhook endpoint, starts with "whsec_".
# With the Stripe CLI, it is shown when you run "stripe listen".
# STRIPE_WEBHOOK_SECRET=whsec_<your-webhook-secret>

# Price IDs from the Stripe product catalog, one per plan and billing period.
# They start with "price_".
# STRIPE_PRICE_PRO_MONTH=price_<pro-monthly>
# STRIPE_PRICE_PRO_YEAR=price_<pro-yearly>
# STRIPE_PRICE_TEAM_MONTH=price_<team-monthly>
# STRIPE_PRICE_TEAM_YEAR=price_<team-yearly>


# -----------------------------------------------------------------------------
# 5. Frontend (frontend/.env.local, not this file)
# -----------------------------------------------------------------------------
# The Next.js app reads its own file, frontend/.env.local, with:
#   NEXT_PUBLIC_API_URL=http://localhost:8000/api
# Default: http://localhost:8000/api
