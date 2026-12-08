"""Configuration de test : base SQLite temporaire, sans données de démo."""
import os
import sys
import tempfile
from pathlib import Path

_tmp = tempfile.mkdtemp(prefix="smartdeck-test-")
os.environ["SMARTDECK_DB"] = str(Path(_tmp) / "test.db")
os.environ["SMARTDECK_SEED_DEMO"] = "0"
os.environ["SMARTDECK_LLM"] = "0"  # pas d'appel à Ollama pendant les tests ; les tests LLM simulent la réponse
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:
        yield c
