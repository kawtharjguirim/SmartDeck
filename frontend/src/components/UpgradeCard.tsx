"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/lib/toast";
import type { User } from "@/lib/types";

type Interval = "month" | "year";

const PLANS: { interval: Interval; label: string; price: string; note: string }[] = [
  { interval: "month", label: "Monthly", price: "$12/mo", note: "Cancel anytime" },
  { interval: "year", label: "Annual", price: "$108/yr", note: "Save 25%" },
];

/** Carte « Upgrade to Pro » de la barre latérale : choix mensuel ou annuel, puis paiement Stripe Checkout. */
export default function UpgradeCard() {
  const toast = useToast();
  const { user, setUser } = useAuth();
  const [busy, setBusy] = useState<Interval | null>(null);
  const [selected, setSelected] = useState<Interval>("year");

  // Retour de Stripe : ?upgrade=success ou ?upgrade=cancel
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const result = params.get("upgrade");
    if (!result) return;
    if (result === "success") {
      api<User>("/me")
        .then((fresh) => {
          setUser(fresh);
          toast("Welcome to SmartDeck Pro!");
        })
        .catch(() => toast("Payment received, refresh the page to see your plan", "error"));
    } else if (result === "cancel") {
      toast("Checkout cancelled, you are still on the free plan", "error");
    }
    window.history.replaceState(null, "", window.location.pathname);
  }, [setUser, toast]);

  const goPro = async (chosen: Interval) => {
    setBusy(chosen);
    try {
      const { url } = await api<{ url: string }>("/billing/checkout", { method: "POST", json: { interval: chosen } });
      window.location.href = url;
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not start the checkout", "error");
      setBusy(null);
    }
  };

  const isPro = user?.plan === "pro" || user?.plan === "team";

  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-surface p-4 shadow-soft">
      <span aria-hidden className="halo -right-10 -top-10 h-28 w-28 bg-rose/40" />
      <div className="relative">
        <Sparkles className="h-5 w-5 text-primary" />
        {isPro ? (
          <>
            <p className="mt-2 flex items-center gap-2 font-bold">
              <Check className="h-4 w-4 text-success" /> Pro plan active
            </p>
            <p className="mt-1 text-xs text-muted">Thank you for supporting SmartDeck.</p>
          </>
        ) : (
          <>
            <p className="mt-2 font-bold">Upgrade to Pro</p>
            <p className="mt-1 text-xs text-muted">Unlock more powerful features and templates.</p>

            <div role="radiogroup" aria-label="Billing period" className="mt-3 grid grid-cols-2 gap-2">
              {PLANS.map((plan) => {
                const active = selected === plan.interval;
                return (
                  <button
                    key={plan.interval}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setSelected(plan.interval)}
                    className={`rounded-xl border p-2 text-left transition ${
                      active ? "border-primary bg-primary/10 shadow-soft" : "border-border hover:border-primary/60"
                    }`}
                  >
                    <span className="block text-xs font-semibold text-muted">{plan.label}</span>
                    <span className="block text-sm font-bold">{plan.price}</span>
                    <span className="block text-[11px] text-accent">{plan.note}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => goPro(selected)}
              disabled={busy !== null}
              className="lift mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-brand text-sm font-semibold text-ink shadow-glow disabled:opacity-70"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {busy ? "Opening checkout…" : "Go Pro →"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
