"use client";

import Link from "next/link";
import { BarChart3, FileText, LayoutGrid, Lightbulb, Plus, Rocket, Zap } from "lucide-react";

interface Props {
  onPdf: () => void;
  onData: () => void;
  onBlank: () => void;
  blankBusy: boolean;
}

export default function SidePanels({ onPdf, onData, onBlank, blankBusy }: Props) {
  return (
    <div className="space-y-5">
      {/* Conseils */}
      <section className="fade-up relative overflow-hidden rounded-2xl border border-border bg-surface p-5 shadow-soft">
        <span aria-hidden className="halo -right-10 -top-10 h-36 w-36 bg-rose/40" />
        <div className="relative flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Lightbulb className="h-4 w-4 text-primary" /> AI Tips
          </h2>
          <span className="rounded-full bg-rose/35 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-accent">Beta</span>
        </div>
        <div className="relative mt-4 rounded-xl border border-border bg-gradient-to-br from-primary/15 via-rose/15 to-transparent p-4">
          <div className="flex items-start gap-3">
            <Rocket className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div>
              <p className="font-bold">Try a template!</p>
              <p className="mt-1 text-sm text-muted">Explore our professional templates for a faster start.</p>
            </div>
          </div>
          <Link href="/templates" className="lift mt-4 inline-flex h-9 items-center gap-2 rounded-full bg-surface px-4 text-sm font-semibold shadow-soft">
            View templates →
          </Link>
        </div>
      </section>

      {/* Actions rapides */}
      <section className="fade-up rounded-2xl border border-border bg-surface p-5 shadow-soft" style={{ animationDelay: "120ms" }}>
        <h2 className="flex items-center gap-2 text-base font-bold">
          <Zap className="h-4 w-4 text-primary" /> Quick Actions
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button type="button" onClick={onPdf} className="lift flex flex-col items-center gap-2 rounded-xl border border-border bg-bg/60 px-3 py-4 text-center text-sm font-semibold">
            <FileText className="h-5 w-5 text-primary" /> From PDF
          </button>
          <button type="button" onClick={onData} className="lift flex flex-col items-center gap-2 rounded-xl border border-border bg-bg/60 px-3 py-4 text-center text-sm font-semibold">
            <BarChart3 className="h-5 w-5 text-primary" /> From Data
          </button>
          <button
            type="button"
            onClick={onBlank}
            disabled={blankBusy}
            className="lift flex flex-col items-center gap-2 rounded-xl border border-border bg-bg/60 px-3 py-4 text-center text-sm font-semibold disabled:opacity-60"
          >
            <Plus className="h-5 w-5 text-primary" /> {blankBusy ? "Creating…" : "Blank Deck"}
          </button>
          <Link href="/templates" className="lift flex flex-col items-center gap-2 rounded-xl border border-border bg-bg/60 px-3 py-4 text-center text-sm font-semibold">
            <LayoutGrid className="h-5 w-5 text-primary" /> Browse Templates
          </Link>
        </div>
      </section>
    </div>
  );
}
