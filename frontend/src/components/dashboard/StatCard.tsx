"use client";

import { ArrowDown, ArrowUp, Download, FileStack, FileText, Layers } from "lucide-react";
import { useEffect, useState } from "react";
import type { DashboardStat } from "@/lib/types";
import { cx } from "@/components/ui";

const META: Record<DashboardStat["key"], { icon: typeof FileStack; tile: string; line: string }> = {
  presentations: { icon: FileStack, tile: "bg-primary/15 text-primary", line: "#E58A52" },
  slides: { icon: Layers, tile: "bg-mauve/15 text-mauve", line: "#B78AAE" },
  exports: { icon: Download, tile: "bg-peach/25 text-accent", line: "#F2A36B" },
  drafts: { icon: FileText, tile: "bg-rose/30 text-accent", line: "#E9A5A5" },
};

/** Compte progressivement jusqu'à la valeur (désactivé avec « réduire les mouvements »). */
export function useCountUp(target: number, duration = 900): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setValue(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setValue(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return value;
}

/** Courbe lissée ; la ligne se dessine à l'affichage (classe spark-line). */
export function Sparkline({ points, color }: { points: number[]; color: string }) {
  if (points.length < 2) return null;
  const W = 120;
  const H = 40;
  const pad = 4;
  const max = Math.max(...points);
  const min = Math.min(...points);
  const span = max - min || 1;
  const xy = points.map((v, i) => [(i / (points.length - 1)) * W, H - pad - ((v - min) / span) * (H - 2 * pad)]);
  let d = `M${xy[0][0]},${xy[0][1]}`;
  for (let i = 1; i < xy.length; i++) {
    const [x0, y0] = xy[i - 1];
    const [x1, y1] = xy[i];
    const mid = (x0 + x1) / 2;
    d += ` C${mid},${y0} ${mid},${y1} ${x1},${y1}`;
  }
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-10 w-20 shrink-0 overflow-visible" aria-hidden>
      <path d={d} pathLength={1} fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" className="spark-line" />
    </svg>
  );
}

function Trend({ value, up }: { value: number; up: boolean | null }) {
  const tone = up === null ? "bg-surface-2 text-muted" : up ? "bg-success/15 text-success" : "bg-danger/15 text-danger";
  const Icon = up === false ? ArrowDown : ArrowUp;
  return (
    <span className={cx("inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-bold", tone)}>
      {up !== null && <Icon className="h-3 w-3" />}
      {`${value > 0 ? "+" : ""}${value}%`}
    </span>
  );
}

export default function StatCard({ stat, delay = 0 }: { stat: DashboardStat; delay?: number }) {
  const meta = META[stat.key];
  const count = useCountUp(stat.value);
  return (
    <div className="lift fade-up rounded-2xl border border-border bg-surface p-5 shadow-soft" style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-center justify-between gap-2">
        <span className={cx("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", meta.tile)}>
          <meta.icon className="h-5 w-5" />
        </span>
        <Trend value={stat.trend} up={stat.trendUp} />
      </div>
      <div className="mt-4 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <p className="font-display text-3xl font-extrabold tabular-nums leading-none">{count}</p>
          <p className="mt-1.5 whitespace-nowrap text-[13px] text-muted">{stat.label}</p>
        </div>
        <Sparkline points={stat.spark} color={meta.line} />
      </div>
    </div>
  );
}
