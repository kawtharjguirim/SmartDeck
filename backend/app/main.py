"""Point d'entrée de l'API SmartDeck AI : uvicorn app.main:app --reload"""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import config
from .db import init_db
from .routes import ai, assistant, auth, billing, catalog, dashboard, decks, me, sharing
from .seed import seed_demo


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    if config.SEED_DEMO:
        seed_demo()
    yield


app = FastAPI(title="SmartDeck AI API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_credentials=False,  # l'authentification passe par un jeton Bearer
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)
for router in (auth.router, me.router, decks.router, sharing.router, billing.router, dashboard.router, ai.router, assistant.router, catalog.router):
    app.include_router(router, prefix="/api")
