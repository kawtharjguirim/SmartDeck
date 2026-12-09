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


PLANS = {
    ("pro", "month"): (config.PRO_PRICE_CENTS, "SmartDeck Pro (monthly)"),
    ("pro", "year"): (config.PRO_ANNUAL_CENTS, "SmartDeck Pro (annual)"),
    ("team", "month"): (config.TEAM_PRICE_CENTS, "SmartDeck Team (monthly)"),
    ("team", "year"): (config.TEAM_ANNUAL_CENTS, "SmartDeck Team (annual)"),
}
PAID_PLANS = {"pro", "team"}


class CheckoutBody(BaseModel):
    plan: Literal["pro", "team"] = "pro"
    interval: Literal["month", "year"] = "month"


def create_checkout_session(user_id: str, email: str, plan: str = "pro", interval: str = "month") -> str:
    """Crée une session Checkout (plan Pro ou Team, mensuel ou annuel) et renvoie son URL."""
    amount, name = PLANS[(plan, interval)]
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
        "line_items[0][price_data][currency]": config.PRO_CURRENCY,
        "line_items[0][price_data][unit_amount]": str(amount),
        "line_items[0][price_data][recurring][interval]": interval,
        "line_items[0][price_data][product_data][name]": name,
    }
    try:
        res = httpx.post(f"{STRIPE_API}/checkout/sessions", data=data,
                         headers={"Authorization": f"Bearer {config.STRIPE_SECRET_KEY}"}, timeout=20)
    except httpx.HTTPError as exc:
        raise HTTPException(502, "Stripe is unreachable, try again later") from exc
    if res.status_code >= 400:
        raise HTTPException(502, "Stripe could not start the checkout")
    return res.json()["url"]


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


@router.post("/checkout")
def checkout(body: CheckoutBody | None = None, user=Depends(current_user)):
    if not config.STRIPE_ENABLED:
        raise HTTPException(503, "Payments are not configured on this server")
    if user["plan"] in PAID_PLANS:
        raise HTTPException(409, "You already have a paid plan")
    choice = body or CheckoutBody()
    return {"url": create_checkout_session(user["id"], user["email"], plan=choice.plan, interval=choice.interval)}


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
            db.execute("UPDATE users SET plan = ?, stripe_customer_id = ? WHERE id = ?",
                       (plan, obj.get("customer"), user_id))
            label = "Team" if plan == "team" else "Pro"
            add_notification(db, user_id, f"Welcome to SmartDeck {label}!", "sparkles", now())
    elif kind == "customer.subscription.deleted":
        db.execute("UPDATE users SET plan = 'free' WHERE stripe_customer_id = ?", (obj.get("customer"),))
    return {"received": True}
