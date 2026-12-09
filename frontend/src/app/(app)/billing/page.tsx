"use client";

import { useEffect, useRef, useState } from "react";
import { Check, CreditCard, Download, ExternalLink, Loader2, Receipt, ShieldCheck, Sparkles, Users } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/lib/toast";
import type { User } from "@/lib/types";
import { Button, Card, cx } from "@/components/ui";

type Interval = "month" | "year";
type PaidPlan = "pro" | "team";

interface Invoice {
  id: string;
  number: string | null;
  created: number;
  amount: number;
  currency: string;
  status: string;
  pdf: string | null;
  url: string | null;
}

interface Overview {
  plan: "free" | "pro" | "team";
  interval: Interval | null;
  status: string | null;
  renews_at: number | null;
  cancel_at_period_end: boolean;
  invoices: Invoice[];
}

// Montants mensuels affichés (animés) et totaux annuels, alignés sur la page d'accueil.
const MONTHLY: Record<PaidPlan, Record<Interval, number>> = {
  pro: { month: 12, year: 9 },
  team: { month: 29, year: 23 },
};
const YEARLY_TOTAL: Record<PaidPlan, number> = { pro: 108, team: 276 };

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

/** Fait défiler un nombre vers sa nouvelle valeur. */
function useCountTo(value: number, duration = 450): number {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now();
    const origin = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(origin + (value - origin) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
      else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return shown;
}

function formatMoney(cents: number, currency: string): string {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: currency.toUpperCase() });
}

function formatDate(unixSeconds: number): string {
  return new Date(unixSeconds * 1000).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

const STATUS_STYLE: Record<string, string> = {
  paid: "bg-success/15 text-success",
  active: "bg-success/15 text-success",
  trialing: "bg-primary/15 text-accent",
  open: "bg-warn/15 text-accent",
  past_due: "bg-danger/15 text-danger",
  unpaid: "bg-danger/15 text-danger",
  canceled: "bg-surface-2 text-muted",
  void: "bg-surface-2 text-muted",
  draft: "bg-surface-2 text-muted",
  uncollectible: "bg-danger/15 text-danger",
};

function StatusPill({ status }: { status: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold capitalize", STATUS_STYLE[status] ?? "bg-surface-2 text-muted")}>
      <span className="relative flex h-2 w-2">
        {(status === "active" || status === "paid") && (
          <span className="absolute inset-0 animate-ping rounded-full bg-current opacity-60" />
        )}
        <span className="relative h-2 w-2 rounded-full bg-current" />
      </span>
      {status.replace("_", " ")}
    </span>
  );
}

export default function BillingPage() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [interval, setInterval] = useState<Interval>("year");
  const [busy, setBusy] = useState<PaidPlan | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loadError, setLoadError] = useState("");

  const load = () =>
    api<Overview>("/billing/overview")
      .then((data) => {
        setOverview(data);
        setLoadError("");
      })
      .catch((e) => setLoadError(e instanceof Error ? e.message : "Could not load billing"));

  useEffect(() => {
    load();
  }, []);

  const currentPlan = (user?.plan ?? "free") as "free" | "pro" | "team";
  const paid = currentPlan !== "free";

  const upgrade = async (plan: PaidPlan) => {
    setBusy(plan);
    try {
      const { url } = await api<{ url: string }>("/billing/checkout", { method: "POST", json: { plan, interval } });
      window.location.href = url;
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not start the checkout", "error");
      setBusy(null);
    }
  };

  const switchPlan = async (plan: PaidPlan) => {
    setBusy(plan);
    try {
      await api("/billing/change-plan", { method: "POST", json: { plan, interval } });
      setUser(await api<User>("/me"));
      await load();
      toast(`Switched to ${PLAN_INFO[plan].name}. Stripe prorated the difference.`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not change the plan", "error");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      {/* En-tête */}
      <header className="fade-up relative overflow-hidden rounded-3xl border border-border bg-surface p-7 shadow-soft md:p-9">
        <span aria-hidden className="halo -left-16 -top-16 h-56 w-56 bg-primary/20" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-accent">
              <CreditCard className="h-3.5 w-3.5" /> Billing
            </p>
            <h1 className="mt-3 text-3xl md:text-4xl">
              You are on{" "}
              <span
                className="bg-gradient-to-r from-primary via-accent to-rose bg-clip-text font-serif italic text-transparent"
                style={{ backgroundSize: "200% 200%", animation: "gradShift 6s ease-in-out infinite" }}
              >
                {currentPlan === "free" ? "Free" : PLAN_INFO[currentPlan].name}
              </span>
            </h1>
            <p className="mt-2 text-muted">
              {paid && overview?.renews_at
                ? overview.cancel_at_period_end
                  ? `Ends on ${formatDate(overview.renews_at)}`
                  : `Renews on ${formatDate(overview.renews_at)}`
                : "Upgrade anytime, changes are prorated automatically."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {overview?.status && <StatusPill status={overview.status} />}
            {overview?.interval && (
              <span className="rounded-full border border-border px-3 py-1 text-xs font-semibold text-muted">
                {overview.interval === "year" ? "Billed yearly" : "Billed monthly"}
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Choix de la période */}
      <div className="flex justify-center">
        <div role="radiogroup" aria-label="Billing period" className="relative inline-grid grid-cols-2 rounded-full border border-border bg-surface p-1">
          <span
            aria-hidden
            className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-brand shadow-soft transition-transform duration-300 ease-out"
            style={{ transform: interval === "year" ? "translateX(100%)" : "translateX(0)" }}
          />
          {(["month", "year"] as Interval[]).map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={interval === value}
              onClick={() => setInterval(value)}
              className={cx(
                "relative z-10 rounded-full px-5 py-2 text-sm font-semibold transition-colors",
                interval === value ? "text-ink" : "text-muted hover:text-text",
              )}
            >
              {value === "month" ? "Monthly" : "Yearly · save 25%"}
            </button>
          ))}
        </div>
      </div>

      {/* Cartes des plans */}
      <div className="grid gap-6 lg:grid-cols-3">
        <FreeCard current={currentPlan === "free"} />
        <PaidCard plan="pro" interval={interval} current={currentPlan} busy={busy} onUpgrade={upgrade} onSwitch={switchPlan} />
        <PaidCard plan="team" interval={interval} current={currentPlan} busy={busy} onUpgrade={upgrade} onSwitch={switchPlan} />
      </div>

      <p className="flex items-center justify-center gap-1.5 text-xs text-muted">
        <ShieldCheck className="h-3.5 w-3.5" /> Secure payment by Stripe
      </p>

      {/* Historique des paiements */}
      <section className="fade-up space-y-4">
        <div className="flex items-center gap-2">
          <Receipt className="h-5 w-5 text-accent" />
          <h2 className="text-xl">Payment history</h2>
        </div>

        <Card className="overflow-hidden p-0">
          {loadError ? (
            <p role="alert" className="p-6 text-sm text-danger">{loadError}</p>
          ) : overview === null ? (
            <div className="space-y-3 p-6">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-10 animate-pulse rounded-xl bg-surface-2" />
              ))}
            </div>
          ) : overview.invoices.length === 0 ? (
            <div className="flex flex-col items-center gap-2 p-10 text-center">
              <span className="float flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-accent">
                <Receipt className="h-6 w-6" />
              </span>
              <p className="font-semibold">No payments yet</p>
              <p className="text-sm text-muted">Your invoices will appear here after your first payment.</p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {overview.invoices.map((inv, i) => (
                <li
                  key={inv.id}
                  className="fade-up flex flex-wrap items-center gap-4 px-6 py-4 transition hover:bg-surface-2/60"
                  style={{ animationDelay: `${i * 50}ms` }}
                >
                  <div className="min-w-[8rem]">
                    <p className="font-semibold">{formatDate(inv.created)}</p>
                    <p className="text-xs text-muted">{inv.number ?? inv.id}</p>
                  </div>
                  <div className="flex-1 font-bold">{formatMoney(inv.amount, inv.currency)}</div>
                  <StatusPill status={inv.status} />
                  <div className="flex items-center gap-1">
                    {inv.pdf && (
                      <a href={inv.pdf} target="_blank" rel="noreferrer" aria-label="Download invoice PDF"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-muted transition hover:scale-110 hover:bg-surface-2 hover:text-text">
                        <Download className="h-4 w-4" />
                      </a>
                    )}
                    {inv.url && (
                      <a href={inv.url} target="_blank" rel="noreferrer" aria-label="Open invoice"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-muted transition hover:scale-110 hover:bg-surface-2 hover:text-text">
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>
    </div>
  );
}

function FreeCard({ current }: { current: boolean }) {
  return (
    <Card className="fade-up group space-y-5 transition duration-300 hover:-translate-y-1 hover:shadow-lift">
      <div className="flex items-center justify-between">
        <h2 className="text-lg">Free</h2>
        {current && <span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold text-muted">Current plan</span>}
      </div>
      <p className="text-sm text-muted">Try the full workflow on a small scale.</p>
      <div className="text-4xl font-extrabold">$0<span className="ml-1 text-sm font-normal text-muted">/ month</span></div>
      <ul className="space-y-2.5 text-sm">
        {FREE_FEATURES.map((f, i) => (
          <li key={f} className="fade-up flex items-center gap-2" style={{ animationDelay: `${150 + i * 60}ms` }}>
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
  current,
  busy,
  onUpgrade,
  onSwitch,
}: {
  plan: PaidPlan;
  interval: Interval;
  current: "free" | "pro" | "team";
  busy: PaidPlan | null;
  onUpgrade: (plan: PaidPlan) => void;
  onSwitch: (plan: PaidPlan) => void;
}) {
  const info = PLAN_INFO[plan];
  const Icon = info.icon;
  const isCurrent = current === plan;
  const hasPaid = current !== "free";
  const isPopular = plan === "pro";
  const amount = useCountTo(MONTHLY[plan][interval]);

  return (
    <Card
      className={cx(
        "fade-up group relative flex flex-col space-y-5 overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-lift",
        isCurrent ? "border-success/50 ring-1 ring-success/30" : isPopular ? "border-primary/40 shadow-lift" : "",
      )}
    >
      {isPopular && <span aria-hidden className="halo -right-12 -top-12 h-40 w-40 bg-primary/25" />}
      {isPopular && (
        <span className="absolute right-4 top-4 rounded-full bg-primary/15 px-2.5 py-1 text-[11px] font-bold text-accent">
          Most popular
        </span>
      )}

      <div className="relative">
        <h2 className="flex items-center gap-2 text-lg">
          <Icon className="h-4 w-4 text-primary transition group-hover:rotate-12" /> {info.name}
        </h2>
        <p className="mt-1 text-sm text-muted">{info.text}</p>
      </div>

      <div className="relative">
        <span className="text-4xl font-extrabold tabular-nums">${amount}</span>
        <span className="ml-1 text-sm text-muted">/ month</span>
        {interval === "year" && (
          <p className="fade-up mt-1 text-xs text-accent">Billed ${YEARLY_TOTAL[plan]} per year</p>
        )}
      </div>

      <ul className="relative flex-1 space-y-2.5 text-sm">
        {info.features.map((f, i) => (
          <li key={`${plan}-${interval}-${f}`} className="fade-up flex items-center gap-2" style={{ animationDelay: `${i * 60}ms` }}>
            <Check className="h-4 w-4 text-success" /> {f}
          </li>
        ))}
      </ul>

      <div className="relative">
        {isCurrent ? (
          <Button className="w-full" disabled>
            <Check className="h-4 w-4" /> Current plan
          </Button>
        ) : (
          <Button
            size="lg"
            className="group/btn w-full"
            onClick={() => (hasPaid ? onSwitch(plan) : onUpgrade(plan))}
            disabled={busy !== null}
          >
            {busy === plan ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Sparkles className="h-5 w-5 transition group-hover/btn:rotate-12 group-hover/btn:scale-110" />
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
