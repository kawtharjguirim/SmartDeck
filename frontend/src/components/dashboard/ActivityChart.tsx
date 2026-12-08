"use client";

import { Activity } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { ActivityData, ActivityPeriod } from "@/lib/types";
import { cx } from "@/components/ui";

const PERIODS: { key: ActivityPeriod; label: string; hint: string }[] = [
  { key: "day", label: "Day", hint: "Last 30 days" },
  { key: "month", label: "Month", hint: "Last 12 months" },
  { key: "year", label: "Year", hint: "All years" },
];

interface Props {
  /** Changer cette valeur recharge les données (après création, export ou suppression). */
  version: number;
}

export default function ActivityChart({ version }: Props) {
  const [period, setPeriod] = useState<ActivityPeriod>("day");
  const [data, setData] = useState<ActivityData | null>(null);

  useEffect(() => {
    let active = true;
    api<ActivityData>(`/dashboard/activity?period=${period}`)
      .then((d) => {
        if (active) setData(d);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [period, version]);

  const buckets = data?.buckets ?? [];
  const max = Math.max(1, ...buckets.map((b) => b.created + b.exported));
  const labelEvery = period === "day" ? 5 : 1;
  const hint = PERIODS.find((p) => p.key === period)?.hint;
  const empty = data !== null && data.totals.created + data.totals.exported === 0;

  return (
    <section id="activity" aria-labelledby="activity-title" className="scroll-mt-24 rounded-2xl border border-border bg-surface p-5 shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="activity-title" className="flex items-center gap-2 text-xl font-bold">
            <Activity className="h-5 w-5 text-primary" /> Activity
          </h2>
          <p className="mt-1 text-sm text-muted">
            {data
              ? `${data.totals.created} created · ${data.totals.exported} exported · ${hint}`
              : "Loading…"}
          </p>
        </div>
        <div role="tablist" aria-label="Activity period" className="flex rounded-full border border-border bg-bg p-1">
          {PERIODS.map((p) => {
            const active = period === p.key;
            return (
              <button
                key={p.key}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setPeriod(p.key)}
                className={cx(
                  "rounded-full px-3.5 py-1.5 text-sm font-semibold transition",
                  active ? "bg-brand text-ink shadow-soft" : "text-muted hover:text-text",
                )}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-6">
        {data === null ? (
          <div className="h-48 animate-pulse rounded-xl bg-surface-2" />
        ) : (
          <div key={period} className="relative">
            <div className="flex h-48 items-end gap-1 sm:gap-1.5">
              {buckets.map((b) => {
                const total = b.created + b.exported;
                const heightPct = (total / max) * 100;
                return (
                  <div key={b.key} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end">
                    <span className="pointer-events-none absolute -top-9 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-text px-2 py-1 text-[11px] font-semibold text-bg shadow-soft group-hover:block">
                      {b.label}: {b.created} created · {b.exported} exported
                    </span>
                    {total > 0 && (
                      <div
                        className="bar-grow flex w-full flex-col overflow-hidden rounded-t-md"
                        style={{ height: `${Math.max(heightPct, 4)}%` }}
                      >
                        <div style={{ height: `${(b.exported / total) * 100}%` }} className="w-full bg-sky" />
                        <div className="w-full flex-1 bg-primary transition group-hover:brightness-110" />
                      </div>
                    )}
                    {total === 0 && <div className="h-px w-full bg-border" />}
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex gap-1 sm:gap-1.5">
              {buckets.map((b, i) => (
                <span key={b.key} className="min-w-0 flex-1 whitespace-nowrap text-center text-[11px] text-muted">
                  {i % labelEvery === 0 || i === buckets.length - 1 ? b.label : ""}
                </span>
              ))}
            </div>
          </div>
        )}
        {empty && <p className="mt-4 text-center text-sm text-muted">No activity in this period yet.</p>}
      </div>

      <div className="mt-4 flex items-center gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-primary" /> Created
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-sky" /> Exported
        </span>
      </div>
    </section>
  );
}
