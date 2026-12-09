"""Abonnement Pro : session Stripe Checkout et webhook qui active le plan."""
import hashlib
import hmac
import json
import time

from typing import Literal

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel

from .. import config
from ..deps import current_user, get_db, now
from ..services import add_notification

router = APIRouter(prefix="/billing", tags=["billing"])
STRIPE_API = "https://api.stripe.com/v1"
TOLERANCE_SECONDS = 300


def price_id(plan: str, interval: str) -> str:
    """Identifiant du prix Stripe (catalogue) pour un plan et une période."""
    value = config.STRIPE_PRICES.get((plan, interval), "")
    if not value:
        raise HTTPException(503, f"Stripe price for {plan} ({interval}) is not configured")
    return value


def plan_from_price(price: str) -> str | None:
    """Retrouve le plan à partir d'un identifiant de prix Stripe."""
    for (plan, _interval), value in config.STRIPE_PRICES.items():
        if value and value == price:
            return plan
    return None


PAID_PLANS = {"pro", "team"}


class CheckoutBody(BaseModel):
    plan: Literal["pro", "team"] = "pro"
    interval: Literal["month", "year"] = "month"


def create_checkout_session(user_id: str, email: str, plan: str = "pro", interval: str = "month") -> str:
    """Crée une session Checkout pour un prix du catalogue Stripe et renvoie son URL."""
    data = {
        "mode": "subscription",
        "success_url": f"{config.FRONTEND_URL}/billing?upgrade=success",
        "cancel_url": f"{config.FRONTEND_URL}/billing?upgrade=cancel",
        "client_reference_id": user_id,
        "customer_email": email,
        "metadata[user_id]": user_id,
        "metadata[plan]": plan,
        "metadata[interval]": interval,
        "line_items[0][quantity]": "1",
        "line_items[0][price]": price_id(plan, interval),
    }
    return stripe_call("POST", "/checkout/sessions", data)["url"]


def verify_signature(payload: bytes, header: str, secret: str, at: float | None = None) -> bool:
    """Vérifie l'en-tête Stripe-Signature (t=...,v1=...) : HMAC-SHA256 sur « t.payload »."""
    parts = dict(item.split("=", 1) for item in header.split(",") if "=" in item)
    timestamp = parts.get("t", "")
    if not timestamp.isdigit():
        return False
    current = time.time() if at is None else at
    if abs(current - int(timestamp)) > TOLERANCE_SECONDS:
        return False
    signed = timestamp.encode() + b"." + payload
    expected = hmac.new(secret.encode(), signed, hashlib.sha256).hexdigest()
    signatures = [v for k, v in (item.split("=", 1) for item in header.split(",") if "=" in item) if k == "v1"]
    return any(hmac.compare_digest(expected, sig) for sig in signatures)


class ChangePlanBody(BaseModel):
    plan: Literal["pro", "team"]
    interval: Literal["month", "year"] = "month"


def stripe_call(method: str, path: str, data: dict | None = None) -> dict:
    """Appel à l'API Stripe (formulaire) ; erreur 502 si Stripe refuse ou ne répond pas."""
    try:
        res = httpx.request(method, f"{STRIPE_API}{path}", data=data,
                            headers={"Authorization": f"Bearer {config.STRIPE_SECRET_KEY}"}, timeout=20)
    except httpx.HTTPError as exc:
        raise HTTPException(502, "Stripe is unreachable, try again later") from exc
    if res.status_code >= 400:
        try:
            message = res.json()["error"]["message"]
        except (ValueError, KeyError, TypeError):
            message = f"HTTP {res.status_code}"
        raise HTTPException(502, f"Stripe: {message}")
    return res.json()


def _interval_of(subscription: dict) -> str | None:
    items = (subscription.get("items") or {}).get("data") or []
    if not items:
        return None
    return ((items[0].get("price") or {}).get("recurring") or {}).get("interval")


@router.get("/overview")
def overview(user=Depends(current_user)):
    """Résumé de l'abonnement et historique des factures, lus chez Stripe."""
    result = {
        "plan": user["plan"] or "free",
        "interval": None,
        "status": None,
        "renews_at": None,
        "cancel_at_period_end": False,
        "invoices": [],
    }
    if not config.STRIPE_ENABLED:
        return result
    subscription_id = user["stripe_subscription_id"]
    if subscription_id:
        sub = stripe_call("GET", f"/subscriptions/{subscription_id}")
        result.update({
            "interval": _interval_of(sub),
            "status": sub.get("status"),
            "renews_at": sub.get("current_period_end"),
            "cancel_at_period_end": bool(sub.get("cancel_at_period_end")),
        })
    customer = user["stripe_customer_id"]
    if customer:
        invoices = stripe_call("GET", f"/invoices?customer={customer}&limit=20").get("data", [])
        result["invoices"] = [
            {
                "id": inv["id"],
                "number": inv.get("number"),
                "created": inv.get("created"),
                "amount": inv.get("amount_paid") or inv.get("amount_due") or 0,
                "currency": inv.get("currency"),
                "status": inv.get("status"),
                "pdf": inv.get("invoice_pdf"),
                "url": inv.get("hosted_invoice_url"),
            }
            for inv in invoices
        ]
    return result


@router.post("/checkout")
def checkout(body: CheckoutBody | None = None, user=Depends(current_user)):
    if not config.STRIPE_ENABLED:
        raise HTTPException(503, "Payments are not configured on this server")
    if user["plan"] in PAID_PLANS:
        raise HTTPException(409, "You already have a paid plan, use change-plan instead")
    choice = body or CheckoutBody()
    return {"url": create_checkout_session(user["id"], user["email"], plan=choice.plan, interval=choice.interval)}


@router.post("/change-plan")
def change_plan(body: ChangePlanBody, user=Depends(current_user), db=Depends(get_db)):
    """Passe l'abonnement en cours à un autre plan ou une autre période, avec proratisation."""
    if not config.STRIPE_ENABLED:
        raise HTTPException(503, "Payments are not configured on this server")
    if user["plan"] not in PAID_PLANS:
        raise HTTPException(409, "No active subscription to change")
    subscription_id = user["stripe_subscription_id"]
    if not subscription_id and user["stripe_customer_id"]:
        # Abonnement payé avant l'enregistrement de son identifiant : on le retrouve chez Stripe.
        found = stripe_call("GET", f"/subscriptions?customer={user['stripe_customer_id']}&status=active&limit=1")
        if found.get("data"):
            subscription_id = found["data"][0]["id"]
            db.execute("UPDATE users SET stripe_subscription_id = ? WHERE id = ?", (subscription_id, user["id"]))
    if not subscription_id:
        raise HTTPException(409, "No active subscription to change")
    target = price_id(body.plan, body.interval)
    subscription = stripe_call("GET", f"/subscriptions/{subscription_id}")
    item = subscription["items"]["data"][0]
    if item["price"]["id"] == target:
        raise HTTPException(409, "You are already on this plan")
    stripe_call("POST", f"/subscriptions/{subscription_id}", {
        "items[0][id]": item["id"],
        "items[0][price]": target,
        "proration_behavior": "create_prorations",
    })
    db.execute("UPDATE users SET plan = ? WHERE id = ?", (body.plan, user["id"]))
    return {"plan": body.plan, "interval": body.interval}


@router.post("/webhook")
async def webhook(request: Request, db=Depends(get_db)):
    if not config.STRIPE_WEBHOOK_SECRET:
        raise HTTPException(503, "Webhook secret is not configured")
    payload = await request.body()
    if not verify_signature(payload, request.headers.get("stripe-signature", ""), config.STRIPE_WEBHOOK_SECRET):
        raise HTTPException(400, "Invalid signature")

    event = json.loads(payload)
    kind = event.get("type")
    obj = event.get("data", {}).get("object", {})

    if kind == "checkout.session.completed":
        user_id = obj.get("client_reference_id") or (obj.get("metadata") or {}).get("user_id")
        if user_id:
            plan = (obj.get("metadata") or {}).get("plan", "pro")
            if plan not in PAID_PLANS:
                plan = "pro"
            db.execute(
                "UPDATE users SET plan = ?, stripe_customer_id = ?, stripe_subscription_id = ? WHERE id = ?",
                (plan, obj.get("customer"), obj.get("subscription"), user_id),
            )
            label = "Team" if plan == "team" else "Pro"
            add_notification(db, user_id, f"Welcome to SmartDeck {label}!", "sparkles", now())
    elif kind == "customer.subscription.updated":
        items = (obj.get("items") or {}).get("data") or []
        plan = plan_from_price(items[0]["price"]["id"]) if items else None
        if plan and obj.get("status") in ("active", "trialing"):
            db.execute("UPDATE users SET plan = ? WHERE stripe_subscription_id = ?", (plan, obj.get("id")))
    elif kind == "customer.subscription.deleted":
        # On ne rétrograde que le compte dont l'abonnement supprimé est bien celui enregistré.
        # Le repli sur le client ne sert qu'aux comptes sans identifiant d'abonnement.
        db.execute(
            "UPDATE users SET plan = 'free', stripe_subscription_id = NULL "
            "WHERE stripe_subscription_id = ? OR (stripe_subscription_id IS NULL AND stripe_customer_id = ?)",
            (obj.get("id"), obj.get("customer")),
        )
    return {"received": True}
