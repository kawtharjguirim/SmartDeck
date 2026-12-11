"""Copie une base SQLite SmartDeck vers PostgreSQL (Neon), sans rien supprimer.

Utilisation, depuis le dossier backend :

    # PowerShell
    $env:DATABASE_URL = "postgresql://..."      # chaîne de connexion Neon (ne la partagez pas)
    python scripts/migrate_sqlite_to_postgres.py data/smartdeck.db

- Crée le schéma PostgreSQL s'il n'existe pas (mêmes tables que l'application).
- Copie chaque table dans l'ordre des clés étrangères.
- Les lignes déjà présentes (même clé primaire) sont conservées telles quelles : le script
  peut être relancé sans créer de doublons.
- Affiche, pour chaque table, le nombre de lignes lues et le total présent dans PostgreSQL.
"""
import os
import sqlite3
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))


def main() -> int:
    if len(sys.argv) != 2:
        print(__doc__)
        return 2
    source = Path(sys.argv[1])
    if not source.is_file():
        print(f"Fichier SQLite introuvable : {source}")
        return 1
    if not os.environ.get("DATABASE_URL", "").startswith(("postgres://", "postgresql://")):
        print("Définissez DATABASE_URL (postgresql://...) avant de lancer la migration.")
        return 1

    from app import db  # importé après la vérification : lit DATABASE_URL

    db.init_db()  # schéma + colonnes ajoutées par les migrations
    src = sqlite3.connect(f"file:{source}?mode=ro", uri=True)
    src.row_factory = sqlite3.Row
    existing = {r[0] for r in src.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}

    dest = db.connect()
    raw = dest._conn
    try:
        for table in db.TABLES:
            if table not in existing:
                print(f"{table:15} absente de la base SQLite, ignorée")
                continue
            pg_cols = [r[0] for r in raw.execute(
                "SELECT column_name FROM information_schema.columns WHERE table_name = %s ORDER BY ordinal_position",
                (table,))]
            sl_cols = [r["name"] for r in src.execute(f"PRAGMA table_info({table})")]
            cols = [c for c in sl_cols if c in pg_cols]
            rows = src.execute(f"SELECT {', '.join(cols)} FROM {table}").fetchall()
            sql = (f"INSERT INTO {table} ({', '.join(cols)}) VALUES ({', '.join(['%s'] * len(cols))}) "
                   "ON CONFLICT DO NOTHING")
            with raw.cursor() as cur:
                cur.executemany(sql, [tuple(r) for r in rows])
            total = raw.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
            print(f"{table:15} {len(rows):6} ligne(s) lue(s), {total:6} dans PostgreSQL")
        dest.commit()
    finally:
        dest.close()
        src.close()
    print("Migration terminée.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
