"""Base SQLite : schéma et connexions. Un fichier, aucun serveur à installer."""
import sqlite3
from pathlib import Path

from . import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    name          TEXT NOT NULL,
    email         TEXT NOT NULL UNIQUE,
    password_hash TEXT,
    provider      TEXT NOT NULL DEFAULT 'email',
    role          TEXT NOT NULL DEFAULT '',
    org           TEXT NOT NULL DEFAULT '',
    bio           TEXT NOT NULL DEFAULT '',
    avatar        TEXT,
    google_email  TEXT,
    settings      TEXT NOT NULL DEFAULT '{}',
    created_at    INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
    token      TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS decks (
    id           TEXT PRIMARY KEY,
    user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title        TEXT NOT NULL,
    template     TEXT NOT NULL,
    lang         TEXT NOT NULL,
    style        TEXT NOT NULL DEFAULT 'Professional',
    audience     TEXT NOT NULL DEFAULT 'Executives',
    objective    TEXT NOT NULL DEFAULT 'Inform',
    status       TEXT NOT NULL DEFAULT 'Completed',
    slides       TEXT NOT NULL DEFAULT '[]',
    exports      INTEGER NOT NULL DEFAULT 0,
    source_files TEXT NOT NULL DEFAULT '[]',
    created_at   INTEGER NOT NULL,
    updated_at   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_decks_user ON decks(user_id, updated_at);
CREATE TABLE IF NOT EXISTS notifications (
    id         TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    text       TEXT NOT NULL,
    icon       TEXT NOT NULL DEFAULT 'bell',
    is_read    INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS oauth_states (
    state      TEXT PRIMARY KEY,
    expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS oauth_tickets (
    ticket     TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token      TEXT NOT NULL,
    expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS export_events (
    id         TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    deck_id    TEXT,
    fmt        TEXT NOT NULL,
    created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_exports_user ON export_events(user_id, created_at);
CREATE TABLE IF NOT EXISTS deck_members (
    deck_id    TEXT NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role       TEXT NOT NULL CHECK (role IN ('viewer', 'editor')),
    created_at INTEGER NOT NULL,
    PRIMARY KEY (deck_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_members_user ON deck_members(user_id);
CREATE TABLE IF NOT EXISTS deck_links (
    deck_id    TEXT PRIMARY KEY REFERENCES decks(id) ON DELETE CASCADE,
    token      TEXT NOT NULL UNIQUE,
    created_at INTEGER NOT NULL
);
"""

# Colonnes ajoutées après la première version : ajoutées si absentes (bases existantes incluses).
MIGRATIONS = [
    ("decks", "favorite", "INTEGER NOT NULL DEFAULT 0"),
    ("users", "plan", "TEXT NOT NULL DEFAULT 'free'"),
    ("users", "stripe_customer_id", "TEXT"),
    ("users", "stripe_subscription_id", "TEXT"),
]


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(config.DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db() -> None:
    Path(config.DB_PATH).parent.mkdir(parents=True, exist_ok=True)
    conn = connect()
    try:
        conn.executescript(SCHEMA)
        for table, column, definition in MIGRATIONS:
            columns = {row["name"] for row in conn.execute(f"PRAGMA table_info({table})")}
            if column not in columns:
                conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")
        conn.commit()
    finally:
        conn.close()
