"""Base de données : SQLite en local, PostgreSQL (Neon) en production.

- Sans DATABASE_URL : un fichier SQLite, aucun serveur à installer (comportement d'origine).
- Avec DATABASE_URL (postgresql://...) : PostgreSQL via psycopg 3 et un pool de connexions.

Les routes écrivent du SQL SQLite (paramètres « ? », accès row["col"] et row[0]).
En mode PostgreSQL, la connexion renvoyée par connect() adapte ce SQL à la volée
(« ? » -> « %s », LIKE -> ILIKE pour garder la recherche insensible à la casse) et
expose les mêmes méthodes (execute, commit, close) ainsi que des lignes au même format.
"""
import re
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

# Ordre d'insertion qui respecte les clés étrangères (utilisé par le script de migration).
TABLES = ["users", "sessions", "decks", "notifications", "oauth_states", "oauth_tickets",
          "export_events", "deck_members", "deck_links"]

IS_POSTGRES = config.DATABASE_URL.startswith(("postgres://", "postgresql://"))

if IS_POSTGRES:
    import psycopg

    IntegrityError: tuple = (sqlite3.IntegrityError, psycopg.IntegrityError)
else:
    IntegrityError = (sqlite3.IntegrityError,)


# --------------------------------------------------------------------------- SQLite

def _connect_sqlite() -> sqlite3.Connection:
    conn = sqlite3.connect(config.DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


# ----------------------------------------------------------------------- PostgreSQL

def pg_schema() -> str:
    # Horodatages en secondes : BIGINT évite tout débordement (INTEGER PostgreSQL = 32 bits).
    return SCHEMA.replace(" INTEGER", " BIGINT")


class Row(tuple):
    """Ligne compatible avec sqlite3.Row : row[0], row["col"], row.keys()."""

    def __new__(cls, names, values):
        row = super().__new__(cls, values)
        row._names = names
        return row

    def __getitem__(self, key):
        if isinstance(key, str):
            try:
                return tuple.__getitem__(self, self._names.index(key))
            except ValueError:
                raise IndexError(f"No column named {key}") from None
        return tuple.__getitem__(self, key)

    def keys(self):
        return list(self._names)


def _row_factory(cursor):
    names = [d.name for d in cursor.description] if cursor.description else []
    return lambda values: Row(names, values)


_PARAM = re.compile(r"\?")
_LIKE = re.compile(r"\bLIKE\b", re.IGNORECASE)


def translate(sql: str) -> str:
    """SQL SQLite -> PostgreSQL pour les requêtes de l'application."""
    sql = sql.replace("%", "%%")          # % littéral (les motifs LIKE passent en paramètres)
    sql = _PARAM.sub("%s", sql)
    return _LIKE.sub("ILIKE", sql)        # LIKE SQLite ignore la casse ASCII ; ILIKE garde ce comportement


_pool = None


def _get_pool():
    global _pool
    if _pool is None:
        from psycopg_pool import ConnectionPool

        _pool = ConnectionPool(
            config.DATABASE_URL,
            min_size=1,
            max_size=config.DB_POOL_SIZE,
            # prepare_threshold=None : pas de requêtes préparées côté serveur (compatible avec le pooler Neon).
            kwargs={"row_factory": _row_factory, "autocommit": False, "prepare_threshold": None},
            check=ConnectionPool.check_connection,  # Neon ferme les connexions inactives
            open=True,
        )
    return _pool


class PgConnection:
    """Connexion du pool avec l'interface utilisée par l'application (execute / commit / close)."""

    def __init__(self):
        self._pool = _get_pool()
        self._conn = self._pool.getconn()

    def execute(self, sql: str, params=()):
        statement = translate(sql)
        # SQLite enregistre True/False comme 1/0 dans les colonnes INTEGER : même conversion ici.
        params = tuple(int(p) if isinstance(p, bool) else p for p in params)
        if not statement.lstrip().upper().startswith(("INSERT", "UPDATE", "DELETE")):
            return self._conn.execute(statement, params)
        # Point de sauvegarde : une violation de contrainte (e-mail déjà pris…) annule seulement
        # cette instruction, comme SQLite, au lieu d'invalider toute la transaction.
        self._conn.execute("SAVEPOINT stmt")
        try:
            cur = self._conn.execute(statement, params)
        except psycopg.Error:
            self._conn.execute("ROLLBACK TO SAVEPOINT stmt")
            raise
        self._conn.execute("RELEASE SAVEPOINT stmt")
        return cur

    def commit(self):
        self._conn.commit()

    def rollback(self):
        self._conn.rollback()

    def close(self):
        if self._conn is None:
            return
        try:
            self._conn.rollback()  # rien d'implicite ne reste ouvert dans le pool
        finally:
            self._pool.putconn(self._conn)
            self._conn = None


# --------------------------------------------------------------------------- commun

def connect():
    return PgConnection() if IS_POSTGRES else _connect_sqlite()


def init_db() -> None:
    if IS_POSTGRES:
        conn = connect()
        try:
            raw = conn._conn
            for statement in filter(str.strip, pg_schema().split(";")):
                raw.execute(statement)
            for table, column, definition in MIGRATIONS:
                definition = definition.replace("INTEGER", "BIGINT")
                raw.execute(f"ALTER TABLE {table} ADD COLUMN IF NOT EXISTS {column} {definition}")
            conn.commit()
        finally:
            conn.close()
        return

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
