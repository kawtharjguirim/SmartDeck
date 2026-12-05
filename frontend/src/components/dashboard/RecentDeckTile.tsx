"use client";

import Link from "next/link";
import { CalendarDays, Copy, MoreHorizontal, Pencil, Star, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatDate } from "@/lib/format";
import type { Deck, Template } from "@/lib/types";
import { cx } from "@/components/ui";
import SlideView from "@/components/SlideView";

interface Props {
  deck: Deck;
  tpl: Template;
  onToggleFavorite: (deck: Deck) => void;
  onDuplicate: (deck: Deck) => void;
  onDelete: (deck: Deck) => void;
}

export default function RecentDeckTile({ deck, tpl, onToggleFavorite, onDuplicate, onDelete }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [starPop, setStarPop] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Le menu se ferme au clic extérieur et à la touche Échap.
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const item = "flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition hover:bg-surface-2";

  return (
    <article className={cx("lift group relative flex flex-col rounded-2xl border border-border bg-surface shadow-soft", menuOpen && "z-30")}>
      <Link href={`/editor/${deck.id}`} className="relative block aspect-[16/10] overflow-hidden rounded-t-2xl border-b border-border bg-surface-2">
        {deck.slides[0] && <SlideView slide={deck.slides[0]} tpl={tpl} />}
        <span className="absolute right-3 top-3 rounded-full bg-surface/95 px-2.5 py-1 text-xs font-semibold shadow-soft">
          {deck.slides.length} slides
        </span>
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-pressed={deck.favorite}
            aria-label={deck.favorite ? "Remove from favorites" : "Add to favorites"}
            onClick={() => {
              setStarPop(true);
              onToggleFavorite(deck);
            }}
            onAnimationEnd={() => setStarPop(false)}
            className={cx("shrink-0 rounded-lg p-1 transition hover:bg-surface-2", starPop && "pop")}
          >
            <Star className={cx("h-4 w-4 transition", deck.favorite ? "fill-primary text-primary" : "text-muted")} />
          </button>
          <Link href={`/editor/${deck.id}`} className="min-w-0 flex-1">
            <h3 className="truncate text-base font-bold">{deck.title}</h3>
          </Link>
          <div ref={menuRef} className="relative">
            <button
              type="button"
              aria-label="More actions"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
              className="rounded-lg p-1 text-muted transition hover:bg-surface-2 hover:text-text"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
            {menuOpen && (
              <div role="menu" className="fade-up absolute right-0 top-8 z-20 w-44 overflow-hidden rounded-xl border border-border bg-surface py-1 shadow-lift">
                <Link role="menuitem" href={`/editor/${deck.id}`} className={item}><Pencil className="h-3.5 w-3.5" /> Edit</Link>
                <button role="menuitem" type="button" className={item} onClick={() => { setMenuOpen(false); onDuplicate(deck); }}>
                  <Copy className="h-3.5 w-3.5" /> Duplicate
                </button>
                <button role="menuitem" type="button" className={cx(item, "text-danger")} onClick={() => { setMenuOpen(false); onDelete(deck); }}>
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            )}
          </div>
        </div>
        <p className="flex items-center gap-1.5 pl-7 text-xs text-muted">
          <CalendarDays className="h-3.5 w-3.5" /> {formatDate(deck.updated)}
        </p>
      </div>
    </article>
  );
}
