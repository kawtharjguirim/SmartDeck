# SmartDeck AI

Application de génération de présentations par IA, en deux parties :

- `frontend/` : interface **Next.js 14 (App Router) + TypeScript + Tailwind CSS + lucide-react**
- `backend/` : API **FastAPI + SQLite** (fichier unique, aucun serveur de base à installer)

Palette : Lime, Sky, Rose, Sunset (dégradé), Success, Destructive, bordure beige. Thème clair et sombre.

## Structure

```
smartdeck-app/
├── backend/
│   ├── app/
│   │   ├── main.py          # application FastAPI, CORS, routeurs sous /api
│   │   ├── config.py        # variables d'environnement
│   │   ├── db.py            # schéma SQLite et connexions
│   │   ├── security.py      # PBKDF2-SHA256 et jetons de session
│   │   ├── deps.py          # session, utilisateur courant
│   │   ├── schemas.py       # validation des entrées (Pydantic)
│   │   ├── services.py      # mise en forme des données, notifications
│   │   ├── content.py       # générateur de contenu (simulation d'IA, FR/EN/AR)
│   │   ├── templates_data.py# 8 modèles
│   │   ├── exporter.py      # export PPTX (python-pptx) et PDF (LibreOffice)
│   │   ├── seed.py          # compte de démonstration
│   │   └── routes/          # auth, me, decks, catalog
│   ├── tests/               # pytest (intégration de l'API)
│   └── requirements.txt
└── frontend/
    ├── src/app/             # pages : /, /login, /signup, /dashboard, /create, /editor/[id],
    │                        #         /templates, /history, /profile, /settings
    ├── src/components/      # SlideView, PresentMode, Pricing, DeckCard, FxRoot (effets), ui
    ├── src/lib/             # client API, authentification, thème, notifications, types
    └── tailwind.config.ts   # couleurs pilotées par variables CSS (clair/sombre)
```

## Démarrage rapide

Prérequis : Python 3.10+, Node.js 18.18+ ; LibreOffice (`soffice`) seulement pour l'export PDF.

### 1. Backend (port 8000)

```bash
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows : .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

La base `backend/data/smartdeck.db` est créée automatiquement. Un compte de démonstration est ajouté à la première exécution :

- e-mail : `demo@smartdeck.ai`
- mot de passe : `password123`

Documentation interactive de l'API : http://localhost:8000/docs

Tests :

```bash
cd backend
pytest
```

### 2. Frontend (port 3000)

```bash
cd frontend
cp .env.example .env.local         # facultatif, la valeur par défaut convient
npm install
npm run dev                        # http://localhost:3000
```

Production : `npm run build` puis `npm start`.

## Variables d'environnement (backend)

| Variable | Défaut | Rôle |
|---|---|---|
| `SMARTDECK_DB` | `backend/data/smartdeck.db` | Chemin du fichier SQLite |
| `SMARTDECK_CORS` | `http://localhost:3000` | Origines autorisées (séparées par des virgules) |
| `SMARTDECK_SEED_DEMO` | `1` | `0` pour ne pas créer le compte de démonstration |
| `SOFFICE_BIN` | `soffice` | Commande LibreOffice pour l'export PDF |

Variable frontend : `NEXT_PUBLIC_API_URL` (défaut `http://localhost:8000/api`).

## API (principales routes, préfixe `/api`)

| Méthode | Route | Description |
|---|---|---|
| POST | `/auth/signup`, `/auth/login`, `/auth/google`, `/auth/logout`, `/auth/forgot` | Authentification |
| GET / PATCH | `/me` | Profil |
| POST | `/me/password`, `/me/google/connect`, `/me/google/disconnect` | Sécurité et comptes liés |
| GET / PATCH | `/me/settings` | Préférences |
| GET / POST | `/me/notifications`, `/me/notifications/read-all` | Notifications |
| GET | `/decks?q=&status=&lang=` | Liste et recherche des présentations |
| POST | `/decks/generate` | Génération à partir de la configuration |
| GET / PATCH / DELETE | `/decks/{id}` | Lecture, modification, suppression |
| POST | `/decks/{id}/duplicate` | Duplication |
| POST | `/decks/{id}/slides/{index}/regenerate` | Régénération d'une slide |
| GET | `/decks/{id}/export/pptx` ou `/pdf` | Export |
| GET | `/templates`, `/health` | Catalogue et supervision |

Toutes les routes sauf `auth/*`, `health` et `templates` exigent l'en-tête `Authorization: Bearer <jeton>`. Chaque compte ne voit que ses propres présentations.

## Limites de ce prototype

- **Google** : la connexion est simulée (sélecteur de compte). Une vraie intégration exige un client OAuth et la vérification de l'ID token côté serveur.
- **Génération** : le contenu est produit par un générateur déterministe, pas par un modèle de langage. Il est isolé dans `backend/app/content.py` (fonction `generate_deck`), à remplacer par un appel LLM qui renvoie le même format de slides.
- **Sources** : les fichiers importés sont enregistrés par nom ; leur contenu n'est pas analysé.
- **Mot de passe oublié** : aucun e-mail n'est envoyé.
- **Édition** : titres, sous-titres, puces, citations et notes sont modifiables. Les mises en page structurées (graphique, deux colonnes, étapes, chiffres) se régénèrent entièrement.
- **Export PDF** : nécessite LibreOffice installé sur la machine.
- **Jeton de session** : stocké dans le navigateur (localStorage si « Se souvenir de moi », sessionStorage sinon). En production, préférer un cookie `HttpOnly`.
- **SQLite** : parfait en local et pour un petit déploiement mono-instance ; pour plusieurs instances, migrer vers PostgreSQL.

## Déploiement en production (offres gratuites)

| Partie | Hébergeur | Configuration |
|---|---|---|
| Frontend Next.js | Vercel | Root Directory `frontend`, variable `NEXT_PUBLIC_API_URL=https://<service>.onrender.com/api` |
| Backend FastAPI | Render (Docker) | `render.yaml` + `backend/Dockerfile` (LibreOffice inclus pour l'export PDF) |
| Base de données | Neon (PostgreSQL) | variable `DATABASE_URL` sur Render |

Variables du backend sur Render (saisies dans le tableau de bord, jamais dans le dépôt) :

| Variable | Rôle |
|---|---|
| `DATABASE_URL` | chaîne de connexion Neon (`postgresql://…?sslmode=require`). Absente : SQLite |
| `SMARTDECK_CORS`, `SMARTDECK_FRONTEND_URL` | URL publique Vercel |
| `LLM_API_KEY` | clé d'une API compatible OpenAI (Groq par défaut) pour la génération IA ; `LLM_API_BASE`, `LLM_MODEL`, `LLM_VISION_MODEL` facultatifs. Sans clé : Ollama, puis générateur déterministe |

Migrer une base SQLite existante vers PostgreSQL (relançable sans doublons) :

```powershell
cd backend
$env:DATABASE_URL = "postgresql://..."
python scripts/migrate_sqlite_to_postgres.py data/smartdeck.db
```

En production, Docling et PaddleOCR ne sont pas installés (trop lourds pour 512 Mo) : les PDF sont lus avec pypdf
et les images sont décrites par le modèle de vision. Le service gratuit Render se met en veille après 15 min
d'inactivité : la première requête suivante peut prendre environ une minute.
