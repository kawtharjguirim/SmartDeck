"use client";

import { Activity } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Activite, ActivitePeriode } from "@/lib/types";
import { cx } from "@/components/ui";

const PERIODES: { key: ActivitePeriode; label: string; caption: string }[] = [
  { key: "jour", label: "Day", caption: "last 30 days" },
  { key: "mois", label: "Month", caption: "last 12 months" },
  { key: "annee", label: "Year", caption: "last 5 years" },
];

/** Libellé court d'une clé de période : 2026-12-05 → 5 Dec, 2026-12 → Dec 26, 2026 → 2026. */
function libelle(cle: string, periode: ActivitePeriode): string {
  if (periode === "annee") return cle;
  if (periode === "mois") {
    const [annee, mois] = cle.split("-").map(Number);
    return new Date(Date.UTC(annee, mois - 1, 1)).toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
  }
  const [annee, mois, jour] = cle.split("-").map(Number);
  return new Date(Date.UTC(annee, mois - 1, jour)).toLocaleDateString("en-US", { day: "numeric", month: "short", timeZone: "UTC" });
}

export default function ActivityChart() {
  const [periode, setPeriode] = useState<ActivitePeriode>("jour");
  const [data, setData] = useState<Activite | null>(null);
  const [erreur, setErreur] = useState(false);

  useEffect(() => {
    let actif = true;
    setErreur(false);
    api<Activite>(`/dashboard/activite?periode=${periode}`)
      .then((d) => actif && setData(d))
      .catch(() => actif && setErreur(true));
    return () => {
      actif = false;
    };
  }, [periode]);

  const points = data?.points ?? [];
  const max = Math.max(1, ...points.map((p) => p.presentations + p.exports));
  const vide = data !== null && data.total.presentations + data.total.exports === 0;
  // Étiquettes espacées pour rester lisibles.
  const pas = periode === "jour" ? 5 : 1;
  const caption = PERIODES.find((p) => p.key === periode)?.caption ?? "";

  return (
    <section id="activity" aria-labelledby="activity-title" className="fade-up scroll-mt-24 rounded-2xl border border-border bg-surface p-4 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="activity-title" className="flex items-center gap-2 text-base font-bold">
            <Activity className="h-4 w-4 text-primary" /> Activity
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            {data ? `${data.total.presentations} presentations · ${data.total.exports} exports, ${caption}` : "Loading…"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div role="tablist" aria-label="Activity period" className="flex gap-1.5">
            {PERIODES.map((p) => {
              const actif = periode === p.key;
              return (
                <button
                  key={p.key}
                  role="tab"
                  aria-selected={actif}
                  type="button"
                  onClick={() => setPeriode(p.key)}
                  className={cx(
                    "rounded-full border px-3 py-1 text-xs font-semibold transition",
                    actif ? "border-transparent bg-brand text-ink" : "border-border bg-surface text-muted hover:text-text",
                  )}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-primary" /> Presentations</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-mauve" /> Exports</span>
      </div>

      <div className="relative mt-3">
        {erreur && <p className="py-10 text-center text-sm text-muted">Activity could not be loaded.</p>}
        {!erreur && data === null && <div className="h-36 animate-pulse rounded-xl bg-surface-2" />}
        {data !== null && (
          <>
            <div className="flex h-36 items-end gap-[3px] border-b border-border pb-px" role="img" aria-label={`Activity ${caption}`}>
              {points.map((p) => {
                const total = p.presentations + p.exports;
                const hauteur = (total / max) * 100;
                return (
                  <div
                    key={p.periode}
                    className="group flex h-full min-w-0 flex-1 flex-col justify-end"
                    title={`${libelle(p.periode, periode)} : ${p.presentations} presentation(s), ${p.exports} export(s)`}
                  >
                    {total > 0 && (
                      <div className="flex w-full flex-col-reverse overflow-hidden rounded-t-md transition group-hover:opacity-80" style={{ height: `${hauteur}%` }}>
                        <span className="w-full bg-primary" style={{ flexGrow: p.presentations }} />
                        <span className="w-full bg-mauve" style={{ flexGrow: p.exports }} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="mt-1.5 flex gap-[3px] text-[10px] text-muted">
              {points.map((p, i) => (
                <span key={p.periode} className="min-w-0 flex-1 truncate text-center">
                  {i % pas === pas - 1 || i === points.length - 1 ? libelle(p.periode, periode) : ""}
                </span>
              ))}
            </div>
            {vide && <p className="mt-2 text-center text-xs text-muted">No activity in this period yet.</p>}
          </>
        )}
      </div>
    </section>
  );
}
