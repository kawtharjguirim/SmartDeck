"""Chargement du fichier backend/.env."""
from pathlib import Path

from app import config


def test_dotenv_loads_values_without_overriding_terminal(tmp_path, monkeypatch):
    env = tmp_path / ".env"
    env.write_text(
        "\ufeff# commentaire\nSMARTDECK_TEST_A=\"valeur a\"\nSMARTDECK_TEST_B=b\nligne sans egal\n",
        encoding="utf-8",
    )
    monkeypatch.delenv("SMARTDECK_TEST_A", raising=False)
    monkeypatch.setenv("SMARTDECK_TEST_B", "depuis-terminal")
    config.load_dotenv(env)
    import os
    assert os.environ["SMARTDECK_TEST_A"] == "valeur a"
    assert os.environ["SMARTDECK_TEST_B"] == "depuis-terminal"
    monkeypatch.delenv("SMARTDECK_TEST_A", raising=False)


def test_missing_dotenv_is_ignored(tmp_path):
    config.load_dotenv(Path(tmp_path) / "absent.env")
