# SmartDeck AI

SmartDeck AI turns an idea, a pasted text, a template or an uploaded document into an editable, presentable slide deck. Generation can run entirely on your own machine through a local language model (Ollama), so your content does not have to leave your computer.

SmartDeck AI is a full-stack web application:

- **Frontend**: Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, lucide-react.
- **Backend**: FastAPI, Pydantic v2, SQLite (a single file, no database server to install).
- **AI**: local models served by Ollama for drafting, vision and semantic search (RAG).
- **Export**: PPTX (python-pptx) and PDF (LibreOffice).
- **Accounts and billing**: password and Google (OpenID Connect) sign-in, Stripe Checkout in test mode.

---

## Table of contents

1. [Features](#features)
2. [Architecture](#architecture)
3. [Prerequisites](#prerequisites)
4. [Quick start](#quick-start)
5. [Using the application](#using-the-application)
6. [Configuration](#configuration)
7. [Optional services](#optional-services)
8. [API reference](#api-reference)
9. [Project structure](#project-structure)
10. [Testing](#testing)
11. [Troubleshooting](#troubleshooting)
12. [Known limitations](#known-limitations)
13. [Security notes](#security-notes)

---

## Features

| Area | What you can do |
|---|---|
| Sign-in | Create an account with e-mail and password, sign in with Google, reset password (request), change password, link or unlink a Google account. |
| Create | Generate a deck from a description, a template, pasted text or uploaded documents (PDF, TXT, Markdown, images). Choose the number of slides (5 to 30), language (English, French, Arabic), style, audience and goal. |
| Templates | Fifteen visual templates, including the SmartDeck Brand template (peach and coral palette). |
| Editor | Edit titles, subtitles, bullets, quotes and speaker notes. Regenerate a single slide. Duplicate, delete and reorder slides. |
| Present | Full-screen presentation mode directly in the browser. |
| Export | Download the deck as PPTX or PDF. Each export is recorded. |
| Sharing | Invite members to a deck and create a read-only share link. |
| Assistant | A presentation coach that suggests questions to prepare for a talk and can rewrite a slide from your own text. |
| Dashboard | Statistics and recent activity; history of your decks with search and status filters. |
| Billing | Free, Pro and Team plans, monthly or yearly, with Stripe Checkout, plan changes with proration, and invoice history. |
| Settings | Profile, preferences, notifications and theme (light or dark). |

---

## Architecture

```
┌──────────────────────┐        JSON / REST        ┌─────────────────────────┐
│ Next.js frontend     │ ───────────────────────▶  │ FastAPI backend (/api)  │
│ localhost:3000       │   Authorization: Bearer   │ localhost:8000          │
└──────────────────────┘                           └───────────┬─────────────┘
                                                               │
                  ┌────────────────────┬───────────────────────┼──────────────────────┐
                  ▼                    ▼                       ▼                      ▼
            SQLite file          Ollama (local)          Stripe API (test)     Google OAuth
         backend/data/*.db   qwen3 · qwen3-vl · bge-m3   (optional)            (optional)
                                                               │
                                              LibreOffice (PDF export, optional)
```

- The backend stores users, sessions, decks, members, share links, notifications and export events in SQLite. Tables are created automatically at startup.
- If Ollama is not reachable, generation falls back to a deterministic generator, so you always get a deck.
- Stripe and Google are optional. Without their credentials, those features are disabled and the rest of the app works.

---

## Prerequisites

| Software | Version | Needed for |
|---|---|---|
| Python | 3.10 or newer (3.12 recommended) | Backend |
| Node.js | 18.18 or newer (20 LTS recommended) | Frontend |
| npm | Installed with Node.js | Frontend packages |
| LibreOffice | Any recent version | PDF export only |
| Ollama | Latest version | Local AI generation (optional but recommended) |
| Stripe CLI | Latest version | Testing webhooks locally (optional) |

Hardware for the local model: a 16 GB RAM machine can run the 8-billion-parameter models on CPU, but the first load is slow (several minutes). A GPU makes generation much faster.

---

## Quick start

Open two terminals, one for the backend and one for the frontend.

### 1. Backend (port 8000)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate            # macOS / Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

On first start:

- the SQLite database is created at `backend/data/smartdeck.db`;
- a demo account is created (unless `SMARTDECK_SEED_DEMO=0`).

Interactive API documentation: <http://localhost:8000/docs>

### 2. Frontend (port 3000)

```powershell
cd frontend
copy .env.example .env.local      # optional: the default already points to localhost:8000
npm install
npm run dev
```

Open <http://localhost:3000>.

### 3. Sign in

Use the demo account, or create your own account from the sign-up page.

| Field | Value |
|---|---|
| E-mail | `demo@smartdeck.ai` |
| Password | `password123` |

> Change or remove this account before any shared or public deployment (`SMARTDECK_SEED_DEMO=0`).

### 4. Production build

```bash
cd frontend
npm run build
npm start                         # serves on port 3000
```

Run the backend without `--reload`, for example `uvicorn app.main:app --host 0.0.0.0 --port 8000`, and put both services behind a reverse proxy with HTTPS.

---

## Using the application

1. **Create a deck.** Open *New presentation*, choose a source (a description, a template or an uploaded file), then set the title, number of slides, language, style, audience and goal. Click *Generate*.
2. **Review and edit.** In the editor, click any text to edit it. Use the slide actions to regenerate a slide, duplicate it or remove it.
3. **Add speaker notes.** Notes are stored with each slide and shown in presentation mode.
4. **Present.** Click *Present* to open full-screen mode. Use the arrow keys to move between slides.
5. **Export.** Choose *Export → PPTX* or *Export → PDF*. PDF export requires LibreOffice.
6. **Share.** Invite a member by e-mail, or create a share link for read-only access.
7. **Upgrade.** Open *Billing* to compare plans and start Stripe Checkout (test mode).

---

## Configuration

### Backend

Create `backend/.env` (never commit it). The file is read at startup. Variables already set in your terminal take priority.

```dotenv
# --- Core ---------------------------------------------------------------
SMARTDECK_DB=backend/data/smartdeck.db
SMARTDECK_CORS=http://localhost:3000
SMARTDECK_FRONTEND_URL=http://localhost:3000
SMARTDECK_SEED_DEMO=1            # 0 = do not create the demo account

# --- Export ------------------------------------------------------------
SOFFICE_BIN=soffice              # full path if LibreOffice is not on PATH

# --- Local AI (Ollama) ---------------------------------------------------
SMARTDECK_LLM=1
OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL=qwen3:8b
OLLAMA_VISION_MODEL=qwen3-vl:8b
OLLAMA_EMBED_MODEL=bge-m3
OLLAMA_TIMEOUT=600               # seconds; first model load on CPU can be slow
SMARTDECK_OCR_LANG=fr            # PaddleOCR language (en, fr, ar, ...)

# --- Google sign-in (optional) -------------------------------------------
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:8000/api/auth/google/callback

# --- Stripe billing, test mode (optional) ---------------------------------
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRICE_PRO_MONTH=price_...
STRIPE_PRICE_PRO_YEAR=price_...
STRIPE_PRICE_TEAM_MONTH=price_...
STRIPE_PRICE_TEAM_YEAR=price_...
```

| Variable | Default | Purpose |
|---|---|---|
| `SMARTDECK_DB` | `backend/data/smartdeck.db` | Path of the SQLite file |
| `SMARTDECK_CORS` | `http://localhost:3000` | Allowed frontend origins, comma-separated |
| `SMARTDECK_FRONTEND_URL` | `http://localhost:3000` | Where users are redirected after Google sign-in and Stripe Checkout |
| `SMARTDECK_SEED_DEMO` | `1` | `1` creates the demo account at startup |
| `SOFFICE_BIN` | `soffice` | LibreOffice command used for PDF export |
| `SMARTDECK_LLM` | `1` | `0` disables Ollama and always uses the deterministic generator |
| `OLLAMA_URL` | `http://localhost:11434` | Ollama server address |
| `OLLAMA_MODEL` | `qwen3:8b` | Model used to write slides |
| `OLLAMA_VISION_MODEL` | `qwen3-vl:8b` | Model used to read images and charts |
| `OLLAMA_EMBED_MODEL` | `bge-m3` | Model used for semantic search over imported documents |
| `OLLAMA_TIMEOUT` | `600` | Request timeout in seconds |
| `SMARTDECK_OCR_LANG` | `fr` | Language used by PaddleOCR |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | empty | Enable Google sign-in when both are set |
| `GOOGLE_REDIRECT_URI` | `http://localhost:8000/api/auth/google/callback` | Must match the redirect URI registered in Google Cloud |
| `STRIPE_SECRET_KEY` | empty | Enables billing when set (use a test key) |
| `STRIPE_WEBHOOK_SECRET` | empty | Verifies Stripe webhook signatures |
| `STRIPE_PRICE_*` | empty | Stripe price IDs for each plan and period |

A fully commented reference is provided in `backend/.env.detailed.example`, and a minimal one in `backend/.env.example`.

### Frontend

| Variable | Default | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000/api` | Base URL of the backend API. Put it in `frontend/.env.local`. |

---

## Optional services

### Ollama (local AI)

1. Install Ollama from <https://ollama.com>.
2. Download the models:

   ```powershell
   ollama pull qwen3:8b
   ollama pull qwen3-vl:8b
   ollama pull bge-m3
   ```

3. Check that the server is running: `ollama list`.

If Ollama is unavailable, SmartDeck still generates decks with its built-in generator. Set `SMARTDECK_LLM=0` to skip the model entirely.

### LibreOffice (PDF export)

Install LibreOffice and make sure `soffice` is on your PATH, or set `SOFFICE_BIN` to its full path, for example:

```dotenv
SOFFICE_BIN=C:\Program Files\LibreOffice\program\soffice.exe
```

PPTX export does not need LibreOffice.

### Document extraction (PDF and images)

- **PDF** is read with `pypdf`, installed with the requirements.
- **Images** are read with PaddleOCR. The requirements include `paddlepaddle` and `paddleocr`, which are large downloads. If they are missing or fail to install, image text is not extracted and the file is reported as skipped.
- **Docling** (optional, listed in the requirements) gives better PDF extraction when installed.

The server must run in the same Python environment where these packages are installed. A common error is `ModuleNotFoundError: No module named 'pypdf'` when uvicorn runs with a different Python than the one you installed into. Check with `python -m pip show pypdf` in the environment you use to start the server.

### Google sign-in

1. In [Google Cloud Console](https://console.cloud.google.com/), create an OAuth client of type *Web application*.
2. Add `http://localhost:8000/api/auth/google/callback` as an authorised redirect URI.
3. Put the client ID and secret in `backend/.env`.
4. Restart the backend. The Google button on the sign-in page now uses the real flow. Without credentials, it opens a demo account picker instead.

### Stripe billing (test mode)

1. Create a Stripe account and switch to **Test mode**.
2. Create four recurring prices in the product catalogue: Pro monthly, Pro yearly, Team monthly, Team yearly. Use one currency for all four.
3. Copy the secret key and the four price IDs into `backend/.env`.
4. Forward webhooks to the backend while developing:

   ```powershell
   stripe listen --forward-to localhost:8000/api/billing/webhook
   ```

   Copy the signing secret printed by the CLI into `STRIPE_WEBHOOK_SECRET`.
5. Use Stripe test card `4242 4242 4242 4242` with any future expiry date and any CVC.

Never use live keys in this project. Test mode does not process real payments.

---

## API reference

All routes are prefixed with `/api`. Interactive documentation is available at `/docs` while the backend runs.

Authentication uses a bearer token: `Authorization: Bearer <token>`. Routes marked *public* do not need it.

| Method | Path | Description |
|---|---|---|
| POST | `/auth/signup` | Create an account (public) |
| POST | `/auth/login` | Sign in with e-mail and password (public) |
| POST | `/auth/google`, `/auth/google/exchange` | Google sign-in completion (public) |
| GET | `/auth/google/config`, `/auth/google/start`, `/auth/google/callback` | Google sign-in flow (public) |
| POST | `/auth/forgot` | Password reset request (public) |
| POST | `/auth/logout` | End the current session |
| GET / PATCH | `/me` | Read or update the profile |
| POST | `/me/password` | Change the password |
| POST | `/me/google/connect`, `/me/google/disconnect` | Link or unlink Google |
| GET / PATCH | `/me/settings` | Preferences |
| GET | `/me/notifications` | Notifications |
| POST | `/me/notifications/read-all` | Mark all notifications as read |
| GET | `/decks` | List decks (query: `q`, `status`, `lang`) |
| POST | `/decks/generate` | Generate a deck from a configuration |
| POST | `/decks/blank` | Create an empty deck |
| GET / PATCH / DELETE | `/decks/{id}` | Read, update or delete a deck |
| POST | `/decks/{id}/duplicate` | Duplicate a deck |
| POST | `/decks/{id}/slides/{index}/regenerate` | Regenerate one slide |
| GET | `/decks/{id}/export/{fmt}` | Export as `pptx` or `pdf` |
| GET / POST | `/decks/{id}/members` | List or add members |
| DELETE | `/decks/{id}/members/{member_id}` | Remove a member |
| GET / POST / DELETE | `/decks/{id}/link` | Read, create or revoke the share link |
| GET | `/shared/{token}` | Read a shared deck (public) |
| GET | `/dashboard/overview`, `/dashboard/activity` | Statistics and recent activity |
| GET | `/billing/overview` | Plan, renewal date and invoices |
| POST | `/billing/checkout` | Start Stripe Checkout |
| POST | `/billing/change-plan` | Change plan with proration |
| POST | `/billing/webhook` | Stripe webhook receiver (signature checked) |
| POST | `/assistant/chat` | Presentation coach |
| POST | `/assistant/rewrite` | Rewrite a slide from supplied text |
| GET | `/ai/status` | Status of the local AI models |
| POST | `/ai/extract` | Extract text from an uploaded file |
| GET | `/templates` | Visual templates (public) |
| GET | `/health` | Health check (public) |

Uploads are limited to 5 MB per file.

---

## Project structure

```
.
├── README.md
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI application, CORS, routers under /api
│   │   ├── config.py            # environment variables and .env loader
│   │   ├── db.py                # SQLite schema and connections
│   │   ├── security.py          # PBKDF2-SHA256 password hashing, session tokens
│   │   ├── deps.py              # current user and session dependencies
│   │   ├── schemas.py           # request validation (Pydantic)
│   │   ├── content.py           # deterministic slide generator (fallback)
│   │   ├── llm.py               # Ollama client (drafting and vision)
│   │   ├── rag.py               # semantic search over imported documents
│   │   ├── sources.py           # document reading (PDF, TXT, Markdown, images)
│   │   ├── exporter.py          # PPTX (python-pptx) and PDF (LibreOffice)
│   │   ├── google_oauth.py      # Google OpenID Connect
│   │   ├── services.py          # shared helpers and notifications
│   │   ├── seed.py              # demo account
│   │   ├── templates_data.py    # the fifteen visual templates
│   │   └── routes/              # auth, me, decks, sharing, billing, dashboard, ai, assistant, catalog
│   ├── tests/                   # pytest suite (API, billing, sharing, models, Google)
│   ├── data/                    # SQLite database (created automatically)
│   ├── requirements.txt
│   ├── .env.example
│   └── .env.detailed.example
└── frontend/
    ├── src/app/                 # pages: /, /login, /signup, /dashboard, /create,
    │                            #        /editor/[id], /templates, /history, /billing,
    │                            #        /profile, /settings, /shared/[token]
    ├── src/components/          # slide view, presentation mode, pricing, deck cards, UI
    ├── src/lib/                 # API client, authentication, theme, types
    ├── public/                  # static assets
    ├── scripts/record-tour.py   # records the landing-page demo video (developer tool)
    ├── tailwind.config.ts
    ├── .env.example
    └── package.json
```

---

## Testing

Backend tests run against a temporary database and do not need Ollama, LibreOffice or Stripe.

```powershell
cd backend
pytest
```

The last recorded run passed **92 tests**.

The frontend is checked by TypeScript compilation and by a production build:

```powershell
cd frontend
npx tsc --noEmit
npm run build
```

---

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `ModuleNotFoundError: No module named 'pypdf'` when uploading a PDF | The server runs in a different Python environment | Install the requirements in the same environment that runs `uvicorn`. |
| Image upload is reported as *Skipped* | PaddleOCR is not installed | Install `paddlepaddle` and `paddleocr` in the server environment. |
| Generation takes several minutes | First load of an 8B model on CPU | Wait for the first request, or set `OLLAMA_MODEL` to a smaller model. |
| Deck is generated but looks generic | Ollama is not reachable, so the built-in generator was used | Start Ollama and check `OLLAMA_URL`. |
| PDF export fails with *LibreOffice (soffice) est requis* | LibreOffice is missing or not on PATH | Install it or set `SOFFICE_BIN`. |
| Frontend shows network errors | Backend is not running, or CORS does not allow the origin | Start the backend on port 8000, and check `SMARTDECK_CORS` and `NEXT_PUBLIC_API_URL`. |
| Google button opens a demo picker | Google credentials are not set | Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `backend/.env`. |
| Google sign-in fails after consent | Redirect URI mismatch | Check `GOOGLE_REDIRECT_URI` and the URI registered in Google Cloud. |
| Checkout or webhook fails | Missing Stripe keys, or webhook secret does not match | Use test keys and the secret printed by `stripe listen`. |
| Changes to `.env` have no effect | Variables are already set in the terminal, which takes priority | Open a new terminal, or unset the variable. |

---

## Known limitations

- **Payments are in test mode.** No real transaction is processed.
- **Failed payments keep paid access.** A subscription in `past_due` or `unpaid` status still grants the paid plan. Fix this before going to production.
- **Single-instance storage.** SQLite is suitable for local use and small single-server deployments. Move to PostgreSQL before running several instances.
- **No e-mail delivery.** Password reset requests are recorded but no e-mail is sent.
- **Local AI needs capable hardware.** Without a GPU, generation with 8B models is slow.
- **Heavy optional extraction stack.** Docling and PaddleOCR are large; without them, text in images is not extracted.
- **Local deployment only.** Hosting, scaling and backups are not covered.

---

## Security notes

- Passwords are stored as PBKDF2-HMAC-SHA256 hashes with 200,000 iterations.
- Sessions expire after 30 days (*Remember me*) or 24 hours otherwise.
- Google sign-in uses OpenID Connect with a CSRF state value and single-use tickets.
- Stripe webhooks are accepted only when their signature is valid and recent (300-second tolerance).
- Never commit `.env` files or real keys. `backend/data/*.db` is excluded by `.gitignore`.
- Use HTTPS and a reverse proxy in any deployment. Consider moving the session token from browser storage to an `HttpOnly` cookie.

---

## License

No license file is included yet. Add one before distributing the project.
