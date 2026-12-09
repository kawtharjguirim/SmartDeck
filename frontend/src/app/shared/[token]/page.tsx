"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Link2Off } from "lucide-react";
import SlideView from "@/components/SlideView";
import Logo from "@/components/Logo";
import { API_URL } from "@/lib/api";
import type { Slide, Template } from "@/lib/types";

interface SharedDeck {
  id: string;
  title: string;
  author: string;
  slides: Slide[];
  templateData: Template;
}

export default function SharedDeckPage({ params }: { params: { token: string } }) {
  const { token } = params;
  const [deck, setDeck] = useState<SharedDeck | null>(null);
  const [failed, setFailed] = useState(false);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    fetch(`${API_URL}/shared/${encodeURIComponent(token)}`)
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status));
        return res.json() as Promise<SharedDeck>;
      })
      .then(setDeck)
      .catch(() => setFailed(true));
  }, [token]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!deck) return;
      if (e.key === "ArrowRight") setIndex((i) => Math.min(i + 1, deck.slides.length - 1));
      if (e.key === "ArrowLeft") setIndex((i) => Math.max(i - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [deck]);

  if (failed) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
        <Link2Off className="h-10 w-10 text-muted" />
        <h1 className="text-2xl">This link is no longer available</h1>
        <p className="text-muted">The owner may have revoked it, or the link is incorrect.</p>
      </main>
    );
  }

  if (!deck) {
    return <main className="flex min-h-screen items-center justify-center text-muted">Loading presentation…</main>;
  }

  const total = deck.slides.length;
  const slide = deck.slides[index];

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-6 p-6">
      <header className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-accent">Shared presentation</p>
          <h1 className="text-2xl">{deck.title}</h1>
          <p className="text-sm text-muted">by {deck.author} · read-only</p>
        </div>
        <Logo />
      </header>

      {slide && (
        <div className="overflow-hidden rounded-2xl border border-border shadow-soft">
          <SlideView slide={slide} tpl={deck.templateData} deckTitle={deck.title} index={index} total={total} />
        </div>
      )}

      <nav className="flex items-center justify-between" aria-label="Slide navigation">
        <button
          type="button"
          onClick={() => setIndex((i) => Math.max(i - 1, 0))}
          disabled={index === 0}
          className="inline-flex h-10 items-center gap-2 rounded-xl px-4 font-semibold text-muted hover:bg-surface-2 hover:text-text disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" /> Previous
        </button>
        <span className="text-sm text-muted">{index + 1} / {total}</span>
        <button
          type="button"
          onClick={() => setIndex((i) => Math.min(i + 1, total - 1))}
          disabled={index >= total - 1}
          className="inline-flex h-10 items-center gap-2 rounded-xl px-4 font-semibold text-muted hover:bg-surface-2 hover:text-text disabled:opacity-40"
        >
          Next <ChevronRight className="h-4 w-4" />
        </button>
      </nav>
    </main>
  );
}
