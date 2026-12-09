"use client";

import { useState } from "react";
import { Check, CreditCard, Loader2, ShieldCheck, Sparkles, Users } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/lib/toast";
import type { User } from "@/lib/types";
import { Button, Card, cx } from "@/components/ui";

type Interval = "month" | "year";
type PaidPlan = "pro" | "team";

const INTERVALS: { value: Interval; label: string }[] = [
  { value: "month", label: "Monthly" },
  { value: "year", label: "Yearly · save 25%" },
];

const PRICES: Record<PaidPlan, Record<Interval, { price: string; unit: string }>> = {
  pro: { month: { price: "$12", unit: "/ month" }, year: { price: "$9", unit: "/ month, billed $108 / year" } },
  team: { month: { price: "$29", unit: "/ month" }, year: { price: "$23", unit: "/ month, billed $276 / year" } },
};

const PLAN_INFO: Record<PaidPlan, { name: string; text: string; features: string[]; icon: typeof Sparkles }> = {
  pro: {
    name: "Pro",
    text: "For people who present every week.",
    features: ["Unlimited presentations", "PPTX and PDF export", "Speaker notes", "Priority generation"],
    icon: Sparkles,
  },
  team: {
    name: "Team",
    text: "Shared workspace for your whole team.",
    features: ["Everything in Pro", "Shared templates and brand kit", "Team analytics", "Admin controls"],
    icon: Users,
  },
};

const FREE_FEATURES = ["5 presentations per month", "8 templates", "PDF export", "FR · EN · AR content"];

export default function BillingPage() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [interval, setInterval] = useState<Interval>("year");
  const [busy, setBusy] = useState<PaidPlan | null>(null);

  const upgrade = async (plan: PaidPlan) => {
    setBusy(plan);
    try {
      const { url } = await api<{ url: string }>("/billing/checkout", {
        method: "POST",
        json: { plan, interval },
      });
      window.location.href = url;
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not start the checkout", "error");
      setBusy(null);
    }
  };

  // Abonné déjà payant : changement de plan sur l'abonnement existant (proratisé par Stripe).
  const switchPlan = async (plan: PaidPlan) => {
    setBusy(plan);
    try {
      await api("/billing/change-plan", { method: "POST", json: { plan, interval } });
      const fresh = await api<User>("/me");
      setUser(fresh);
      toast(`You are now on ${PLAN_INFO[plan].name}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not change the plan", "error");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header className="fade-up flex flex-col items-center gap-4 text-center">
        <p className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-accent">
          <CreditCard className="h-3.5 w-3.5" /> Billing
        </p>
        <h1 className="text-3xl md:text-4xl">Simple plans that grow with you</h1>

        <div role="radiogroup" aria-label="Billing period" className="inline-flex rounded-full border border-border bg-surface p-1">
          {INTERVALS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={interval === opt.value}
              onClick={() => setInterval(opt.value)}
              className={cx(
                "rounded-full px-4 py-1.5 text-sm font-semibold transition disabled:opacity-60",
                interval === opt.value ? "bg-brand text-ink shadow-soft" : "text-muted hover:text-text",
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <FreeCard user={user} />
        <PaidCard plan="pro" interval={interval} user={user} busy={busy} onUpgrade={upgrade} onSwitch={switchPlan} />
        <PaidCard plan="team" interval={interval} user={user} busy={busy} onUpgrade={upgrade} onSwitch={switchPlan} />
      </div>

      <p className="flex items-center justify-center gap-1.5 text-xs text-muted">
        <ShieldCheck className="h-3.5 w-3.5" /> Secure payment by Stripe
      </p>
    </div>
  );
}

function FreeCard({ user }: { user: User | null }) {
  const current = user?.plan === "free" || !user;
  return (
    <Card className="fade-up space-y-4" tilt>
      <div className="flex items-center justify-between">
        <h2 className="text-lg">Free</h2>
        {current && <span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold text-muted">Current plan</span>}
      </div>
      <p className="text-sm text-muted">Try the full workflow on a small scale.</p>
      <ul className="space-y-2 text-sm">
        {FREE_FEATURES.map((f) => (
          <li key={f} className="flex items-center gap-2">
            <Check className="h-4 w-4 text-success" /> {f}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function PaidCard({
  plan,
  interval,
  user,
  busy,
  onUpgrade,
  onSwitch,
}: {
  plan: PaidPlan;
  interval: Interval;
  user: User | null;
  busy: PaidPlan | null;
  onUpgrade: (plan: PaidPlan) => void;
  onSwitch: (plan: PaidPlan) => void;
}) {
  const info = PLAN_INFO[plan];
  const Icon = info.icon;
  const price = PRICES[plan][interval];
  const isCurrent = user?.plan === plan;
  const hasPaid = user?.plan === "pro" || user?.plan === "team";
  const isPopular = plan === "pro";

  return (
    <Card
      className={cx(
        "fade-up relative flex flex-col space-y-5 overflow-hidden",
        isPopular ? "border-primary/40 shadow-lift" : "",
      )}
      tilt
    >
      {isPopular && <span aria-hidden className="halo -right-12 -top-12 h-40 w-40 bg-primary/25" />}
      {isPopular && (
        <span className="absolute right-4 top-4 rounded-full bg-primary/15 px-2.5 py-1 text-[11px] font-bold text-accent">
          Most popular
        </span>
      )}

      <div className="relative">
        <h2 className="flex items-center gap-2 text-lg">
          <Icon className="h-4 w-4 text-primary" /> {info.name}
        </h2>
        <p className="mt-1 text-sm text-muted">{info.text}</p>
      </div>

      <div className="relative">
        <span className="text-4xl font-extrabold">{price.price}</span>
        <span className="ml-1 text-sm text-muted">{price.unit}</span>
      </div>

      <ul className="relative flex-1 space-y-2 text-sm">
        {info.features.map((f) => (
          <li key={f} className="flex items-center gap-2">
            <Check className="h-4 w-4 text-success" /> {f}
          </li>
        ))}
      </ul>

      <div className="relative">
        {isCurrent ? (
          <Button className="w-full" disabled>Current plan</Button>
        ) : (
          <Button
            size="lg"
            className="group w-full"
            onClick={() => (hasPaid ? onSwitch(plan) : onUpgrade(plan))}
            disabled={busy !== null}
          >
            {busy === plan ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Sparkles className="h-5 w-5 transition group-hover:rotate-12" />
            )}
            {busy === plan
              ? hasPaid ? "Switching…" : "Opening checkout…"
              : hasPaid ? `Switch to ${info.name}` : `Upgrade to ${info.name}`}
          </Button>
        )}
      </div>
    </Card>
  );
}
