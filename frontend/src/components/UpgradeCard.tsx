"use client";

import { Sparkles } from "lucide-react";
import { useToast } from "@/lib/toast";

/** Carte « Upgrade to Pro » de la barre latérale. Pas de facturation dans ce prototype : le bouton l'indique. */
export default function UpgradeCard() {
  const toast = useToast();
  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-surface p-4 shadow-soft">
      <span aria-hidden className="halo -right-10 -top-10 h-28 w-28 bg-rose/40" />
      <div className="relative">
        <Sparkles className="h-5 w-5 text-primary" />
        <p className="mt-2 font-bold">Upgrade to Pro</p>
        <p className="mt-1 text-xs text-muted">Unlock more powerful features and templates.</p>
        <button
          type="button"
          onClick={() => toast("Pro plans are not available in this prototype yet", "error")}
          className="lift mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-brand text-sm font-semibold text-ink shadow-glow"
        >
          Go Pro →
        </button>
      </div>
    </div>
  );
}
