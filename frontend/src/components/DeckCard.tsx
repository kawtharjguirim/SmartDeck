"use client";

import Link from "next/link";
import { Copy, Pencil, Trash2 } from "lucide-react";
import { formatDate } from "@/lib/format";
import type { Deck, Template } from "@/lib/types";
import SlideView from "./SlideView";
import { Badge, Button } from "./ui";

interface Props {
  deck: Deck;
  tpl: Template;
  onDuplicate?: (deck: Deck) => void;
  onDelete?: (deck: Deck) => void;
}

export default function DeckCard({ deck, tpl, onDuplicate, onDelete }: Props) {
  return (
    <div className="tilt group flex flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
      <Link href={`/editor/${deck.id}`} className="block aspect-video overflow-hidden border-b border-border">
        {deck.slides[0] && <SlideView slide={deck.slides[0]} tpl={tpl} />}
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <Link href={`/editor/${deck.id}`} className="min-w-0">
            <h3 className="truncate text-base">{deck.title}</h3>
          </Link>
          <Badge tone={deck.status === "Completed" ? "success" : "warn"}>{deck.status}</Badge>
        </div>
        <p className="text-xs text-muted">
          {deck.slides.length} slides · {deck.lang.toUpperCase()} · {tpl.name} · {formatDate(deck.updated)}
        </p>
        <div className="mt-auto flex items-center gap-2">
          <Link href={`/editor/${deck.id}`}>
            <Button size="sm" variant="soft"><Pencil className="h-3.5 w-3.5" /> Edit</Button>
          </Link>
          {onDuplicate && (
            <Button size="sm" variant="ghost" aria-label="Duplicate" onClick={() => onDuplicate(deck)}>
              <Copy className="h-3.5 w-3.5" />
            </Button>
          )}
          {onDelete && (
            <Button size="sm" variant="ghost" aria-label="Delete" onClick={() => onDelete(deck)} className="hover:text-danger">
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
