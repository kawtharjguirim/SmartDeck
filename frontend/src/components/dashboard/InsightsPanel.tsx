import Link from "next/link";
import { ArrowRight, BarChart3, Download, FileText, Palette, Sparkles } from "lucide-react";
import type { DashboardInsight } from "@/lib/types";

const ICONS: Record<DashboardInsight["icon"], typeof BarChart3> = {
  chart: BarChart3,
  palette: Palette,
  file: FileText,
  download: Download,
};

export default function InsightsPanel({ items }: { items: DashboardInsight[] }) {
  return (
    <section aria-labelledby="insights-title" className="fade-up relative overflow-hidden rounded-2xl border border-border bg-surface p-5 shadow-soft">
      <span className="halo -right-12 -top-12 h-40 w-40 bg-rose/40" aria-hidden />
      <div className="relative flex items-center justify-between">
        <h2 id="insights-title" className="flex items-center gap-2 text-base font-bold">
          <Sparkles className="h-4 w-4 text-primary" /> AI Insights
        </h2>
        <span className="rounded-full bg-rose/35 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-accent">Beta</span>
      </div>
      <p className="relative mt-1 text-sm text-muted">Smart suggestions to improve your presentations</p>

      <ul className="relative mt-4 space-y-3">
        {items.length === 0 && (
          <li className="rounded-xl bg-surface-2 p-4 text-sm text-muted">No suggestions right now. Your workspace looks great.</li>
        )}
        {items.map((item, i) => {
          const Icon = ICONS[item.icon];
          return (
            <li key={item.id} className="fade-up" style={{ animationDelay: `${120 + i * 90}ms` }}>
              <Link
                href={item.href}
                className="lift group flex items-start gap-3 rounded-xl border border-border bg-bg/60 p-3 transition hover:border-primary/50"
              >
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-accent">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{item.title}</span>
                  <span className="mt-0.5 block text-sm text-muted">{item.text}</span>
                </span>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border text-accent transition group-hover:bg-brand group-hover:text-ink">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
