"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { Button, cx } from "./ui";

/** Anime la valeur affichée de sa valeur précédente vers la nouvelle. */
function useCountTo(value: number, duration = 500): number {
  const [shown, setShown] = useState(value);
  const fromRef = useRef(value);
  useEffect(() => {
    const from = fromRef.current;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(from + (value - from) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
      else fromRef.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return shown;
}

const PLANS = [
  {
    name: "Free",
    m: 0,
    y: 0,
    text: "Try the full workflow on a small scale.",
    features: ["5 presentations per month", "8 templates", "PDF export", "FR · EN · AR content"],
    cta: "Start free",
    hot: false,
  },
  {
    name: "Pro",
    m: 12,
    y: 9,
    text: "For people who present every week.",
    features: ["Unlimited presentations", "PPTX and PDF export", "Speaker notes", "Priority generation"],
    cta: "Go Pro",
    hot: true,
  },
  {
    name: "Team",
    m: 29,
    y: 23,
    text: "Shared workspace for your whole team.",
    features: ["Everything in Pro", "Shared templates and brand kit", "Team analytics", "Admin controls"],
    cta: "Contact sales",
    hot: false,
  },
];

function PriceNumber({ value }: { value: number }) {
  const shown = useCountTo(value);
  return (
    <span className="font-display text-5xl font-extrabold tracking-tight">
      ${shown}
    </span>
  );
}

export default function Pricing() {
  const [yearly, setYearly] = useState(false);
  return (
    <section id="pricing" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-20">
      <div className="rv text-center">
        <p className="text-sm font-bold uppercase tracking-widest text-accent">Pricing</p>
        <h2 className="mt-2 text-4xl md:text-5xl">Simple plans that grow with you</h2>
        <div className="mx-auto mt-8 inline-flex rounded-full border border-border bg-surface p-1">
          {[
            { label: "Monthly", value: false },
            { label: "Yearly · save 25%", value: true },
          ].map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => setYearly(opt.value)}
              aria-pressed={yearly === opt.value}
              className={cx(
                "rounded-full px-4 py-2 text-sm font-semibold transition",
                yearly === opt.value ? "bg-brand text-ink shadow-soft" : "text-muted hover:text-text",
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {PLANS.map((plan, i) => (
          <div
            key={plan.name}
            className={cx(
              "rv tilt relative flex flex-col rounded-2xl border bg-surface p-7 shadow-soft",
              plan.hot ? "border-primary ring-4 ring-primary/15 md:top-[-12px]" : "border-border",
            )}
            style={{ ["--d" as string]: `${i * 120}ms` }}
          >
            {plan.hot && (
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand px-3 py-1 text-xs font-bold text-ink shadow-soft">
                Most popular
              </span>
            )}
            <h3 className="text-xl">{plan.name}</h3>
            <p className="mt-1 text-sm text-muted">{plan.text}</p>
            <div className="mt-6 flex items-end gap-1">
              <PriceNumber value={yearly ? plan.y : plan.m} />
              <span className="pb-2 text-sm text-muted">/ month</span>
            </div>
            <ul className="mt-6 flex-1 space-y-3">
              {plan.features.map((f) => (
                <li key={f} className="flex items-start gap-2.5 text-sm">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                  {f}
                </li>
              ))}
            </ul>
            <Link href="/signup" className="mt-8">
              <Button variant={plan.hot ? "primary" : "outline"} className="w-full">
                {plan.cta}
              </Button>
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}
