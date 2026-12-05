"""Tableau de bord : indicateurs, tendances, présentations récentes, conseils et activité."""
import json
from collections import Counter
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException

from ..deps import current_user, get_db, now
from ..services import deck_out
from ..templates_data import TEMPLATES

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

DAY = 86400
# Activité : nombre de points par période (jours, mois, années) et format de regroupement.
ACTIVITE = {"jour": (30, "%Y-%m-%d"), "mois": (12, "%Y-%m"), "annee": (5, "%Y")}
WEEK = 7 * DAY
WINDOW = 30 * DAY          # période de comparaison des tendances
SPARK_WEEKS = 12           # points des mini-graphiques
RECENT_LIMIT = 6
FILTERS = ("all", "recent", "favorites", "drafts")


def _trend(current: int, previous: int) -> int:
    """Variation en pourcentage entre deux périodes ; 100 % si la période précédente était vide."""
    if previous == 0:
        return 100 if current else 0
    return round((current - previous) * 100 / previous)


def _spark(pairs: list[tuple[int, int]], at: int) -> list[int]:
    """Total cumulé à la fin de chacune des 12 dernières semaines (pairs = (date, poids))."""
    base = 0
    weekly = [0] * SPARK_WEEKS
    for ts, weight in pairs:
        age_weeks = max(0, at - ts) // WEEK
        if age_weeks >= SPARK_WEEKS:
            base += weight
        else:
            weekly[SPARK_WEEKS - 1 - age_weeks] += weight
    series, total = [], base
    for weight in weekly:
        total += weight
        series.append(total)
    return series


def _window_sums(pairs: list[tuple[int, int]], at: int) -> tuple[int, int]:
    """Totaux (période courante, période précédente) sur deux fenêtres de WINDOW secondes."""
    current = sum(w for ts, w in pairs if ts >= at - WINDOW)
    previous = sum(w for ts, w in pairs if at - 2 * WINDOW <= ts < at - WINDOW)
    return current, previous


def _insights(decks: list[tuple[object, list[dict]]], exports_total: int) -> list[dict]:
    """Conseils calculés à partir des présentations : seuls les deux plus pertinents sont renvoyés."""
    items: list[dict] = []
    drafts = [row for row, _ in decks if row["status"] == "Draft"]
    if decks:
        row, slides = decks[0]
        if not any(s.get("type") in ("chart", "stats") for s in slides):
            items.append({
                "id": "visuals", "icon": "chart", "title": "Add more visuals",
                "text": "Your last presentation could benefit from more charts and images.",
                "href": f"/editor/{row['id']}",
            })
    used = {row["template"] for row, _ in decks}
    if len(used) < len(TEMPLATES):
        items.append({
            "id": "templates", "icon": "palette", "title": "Try a new template",
            "text": "Explore our modern templates for better engagement.", "href": "/templates",
        })
    if drafts:
        items.append({
            "id": "drafts", "icon": "file", "title": "Finish your drafts",
            "text": f"{len(drafts)} draft{'s' if len(drafts) > 1 else ''} waiting to be completed.",
            "href": "/dashboard?filter=drafts",
        })
    if decks and exports_total == 0:
        items.append({
            "id": "export", "icon": "download", "title": "Export your first deck",
            "text": "Download a deck as PPTX or PDF from the editor.", "href": "/history",
        })
    return items[:2]


@router.get("")
def dashboard(filter: str = "all", q: str = "", user=Depends(current_user), db=Depends(get_db)):
    if filter not in FILTERS:
        raise HTTPException(422, "Unknown filter")
    at = now()
    rows = db.execute("SELECT * FROM decks WHERE user_id = ? ORDER BY updated_at DESC", (user["id"],)).fetchall()
    exports = db.execute("SELECT created_at FROM export_events WHERE user_id = ?", (user["id"],)).fetchall()
    parsed = [(row, json.loads(row["slides"])) for row in rows]

    # Paires (date de création, poids) pour les tendances et les mini-graphiques.
    created_decks = [(row["created_at"], 1) for row, _ in parsed]
    created_slides = [(row["created_at"], len(slides)) for row, slides in parsed]
    created_drafts = [(row["created_at"], 1) for row, _ in parsed if row["status"] == "Draft"]
    export_pairs = [(r["created_at"], 1) for r in exports]

    def stat(key: str, label: str, value: int, pairs: list[tuple[int, int]]) -> dict:
        current, previous = _window_sums(pairs, at)
        change = _trend(current, previous)
        return {
            "key": key, "label": label, "value": value, "trend": change,
            "trendUp": change > 0 if change else None,
            "spark": _spark(pairs, at),
        }

    stats = [
        stat("presentations", "Presentations", len(rows), created_decks),
        stat("slides", "Total slides", sum(len(s) for _, s in parsed), created_slides),
        stat("exports", "Exports", sum(row["exports"] for row, _ in parsed), export_pairs),
        stat("drafts", "Drafts", len(created_drafts), created_drafts),
    ]

    def matches(row, name: str) -> bool:
        if name == "favorites":
            return bool(row["favorite"])
        if name == "drafts":
            return row["status"] == "Draft"
        if name == "recent":
            return row["updated_at"] >= at - WEEK
        return True

    counts = {name: sum(1 for row, _ in parsed if matches(row, name)) for name in FILTERS}
    needle = q.strip().casefold()
    recent = [
        deck_out(row) for row, _ in parsed
        if matches(row, filter) and (not needle or needle in row["title"].casefold())
    ][:RECENT_LIMIT]

    exports_total = sum(row["exports"] for row, _ in parsed)
    return {
        "stats": stats,
        "recent": recent,
        "counts": counts,
        "insights": _insights(parsed, exports_total),
    }


def _cles(at: int, periode: str) -> list[str]:
    """Clés des périodes à afficher, de la plus ancienne à la plus récente (UTC)."""
    nombre, fmt = ACTIVITE[periode]
    d = datetime.fromtimestamp(at, tz=timezone.utc)
    if periode == "jour":
        return [(d - timedelta(days=i)).strftime(fmt) for i in range(nombre - 1, -1, -1)]
    if periode == "mois":
        annee, mois, cles = d.year, d.month, []
        for _ in range(nombre):
            cles.append(datetime(annee, mois, 1).strftime(fmt))
            mois -= 1
            if mois == 0:
                mois, annee = 12, annee - 1
        return cles[::-1]
    return [str(d.year - i) for i in range(nombre - 1, -1, -1)]


def _cle(ts: int, periode: str) -> str:
    return datetime.fromtimestamp(ts, tz=timezone.utc).strftime(ACTIVITE[periode][1])


@router.get("/activite")
def activite(periode: str = "jour", user=Depends(current_user), db=Depends(get_db)):
    """Présentations créées et exports par jour, par mois ou par année."""
    if periode not in ACTIVITE:
        raise HTTPException(422, "Unknown period")
    at = now()
    decks = db.execute("SELECT created_at FROM decks WHERE user_id = ?", (user["id"],)).fetchall()
    exports = db.execute("SELECT created_at FROM export_events WHERE user_id = ?", (user["id"],)).fetchall()
    crees = Counter(_cle(r["created_at"], periode) for r in decks)
    exportes = Counter(_cle(r["created_at"], periode) for r in exports)
    points = [
        {"periode": cle, "presentations": crees.get(cle, 0), "exports": exportes.get(cle, 0)}
        for cle in _cles(at, periode)
    ]
    return {
        "periode": periode,
        "points": points,
        "total": {
            "presentations": sum(p["presentations"] for p in points),
            "exports": sum(p["exports"] for p in points),
        },
    }
