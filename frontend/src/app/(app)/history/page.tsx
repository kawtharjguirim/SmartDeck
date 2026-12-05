"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Copy, Download, Eye, Pencil, Search, Trash2 } from "lucide-react";
import { api, downloadExport } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { SAMPLE_TEMPLATE } from "@/lib/samples";
import { useToast } from "@/lib/toast";
import type { Deck, Template } from "@/lib/types";
import SlideView from "@/components/SlideView";
import { Badge, Button, EmptyState, Input, Modal, Select } from "@/components/ui";

export default function HistoryPage() {
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [lang, setLang] = useState("all");
  const [decks, setDecks] = useState<Deck[] | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [preview, setPreview] = useState<{ deck: Deck; index: number } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Deck | null>(null);

  useEffect(() => {
    api<Template[]>("/templates").then(setTemplates).catch(() => undefined);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (status !== "all") params.set("status", status);
    if (lang !== "all") params.set("lang", lang);
    const timer = setTimeout(() => {
      api<Deck[]>(`/decks?${params.toString()}`)
        .then(setDecks)
        .catch((e: Error) => toast(e.message, "error"));
    }, 250);
    return () => clearTimeout(timer);
  }, [query, status, lang, toast]);

  const tplOf = useMemo(() => (id: string) => templates.find((t) => t.id === id) ?? SAMPLE_TEMPLATE, [templates]);

  const duplicate = async (deck: Deck) => {
    const copy = await api<Deck>(`/decks/${deck.id}/duplicate`, { method: "POST" });
    setDecks((list) => [copy, ...(list ?? [])]);
    toast("Presentation duplicated");
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    await api(`/decks/${pendingDelete.id}`, { method: "DELETE" });
    setDecks((list) => (list ?? []).filter((d) => d.id !== pendingDelete.id));
    setPendingDelete(null);
    toast("Presentation deleted");
  };

  const exportDeck = async (deck: Deck, fmt: "pptx" | "pdf") => {
    try {
      await downloadExport(deck, fmt);
      toast(`${fmt.toUpperCase()} downloaded`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Export failed", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted">Library</p>
        <h1 className="mt-1 text-3xl md:text-4xl">History</h1>
      </div>

      <div className="grid gap-3 md:grid-cols-[1fr_180px_180px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by title" className="pl-10" aria-label="Search presentations" />
        </div>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
          <option value="all">All statuses</option>
          <option value="Completed">Completed</option>
          <option value="Draft">Draft</option>
        </Select>
        <Select value={lang} onChange={(e) => setLang(e.target.value)} aria-label="Filter by language">
          <option value="all">All languages</option>
          <option value="en">English</option>
          <option value="fr">Français</option>
          <option value="ar">العربية</option>
        </Select>
      </div>

      {decks === null && <p className="text-sm text-muted">Loading…</p>}
      {decks !== null && decks.length === 0 && (
        <EmptyState icon={<Search className="h-6 w-6" />} title="Nothing found" text="Try another search, or clear the filters." />
      )}

      {decks !== null && decks.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
          <ul className="divide-y divide-border">
            {decks.map((deck, i) => (
              <li key={deck.id} className="rv flex flex-col gap-4 p-4 sm:flex-row sm:items-center" style={{ ["--d" as string]: `${Math.min(i, 8) * 50}ms` }}>
                <button
                  onClick={() => setPreview({ deck, index: 0 })}
                  className="aspect-video w-full shrink-0 overflow-hidden rounded-xl border border-border sm:w-40"
                  aria-label={`Preview ${deck.title}`}
                >
                  {deck.slides[0] && <SlideView slide={deck.slides[0]} tpl={tplOf(deck.template)} />}
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/editor/${deck.id}`} className="truncate font-semibold hover:text-accent">{deck.title}</Link>
                    <Badge tone={deck.status === "Completed" ? "success" : "warn"}>{deck.status}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {tplOf(deck.template).name} · {deck.lang.toUpperCase()} · {deck.slides.length} slides · {deck.exports} exports · updated {formatDate(deck.updated)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button size="sm" variant="ghost" aria-label="Preview" onClick={() => setPreview({ deck, index: 0 })}><Eye className="h-4 w-4" /></Button>
                  <Link href={`/editor/${deck.id}`}><Button size="sm" variant="ghost" aria-label="Edit"><Pencil className="h-4 w-4" /></Button></Link>
                  <Button size="sm" variant="ghost" aria-label="Duplicate" onClick={() => duplicate(deck)}><Copy className="h-4 w-4" /></Button>
                  <Button size="sm" variant="outline" onClick={() => exportDeck(deck, "pptx")}><Download className="h-3.5 w-3.5" /> PPTX</Button>
                  <Button size="sm" variant="outline" onClick={() => exportDeck(deck, "pdf")}><Download className="h-3.5 w-3.5" /> PDF</Button>
                  <Button size="sm" variant="ghost" aria-label="Delete" onClick={() => setPendingDelete(deck)} className="hover:text-danger"><Trash2 className="h-4 w-4" /></Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Modal open={preview !== null} onClose={() => setPreview(null)} title={preview?.deck.title ?? "Preview"}>
        {preview && (
          <div className="space-y-4">
            <div className="aspect-video overflow-hidden rounded-xl border border-border">
              <SlideView
                slide={preview.deck.slides[preview.index]}
                tpl={tplOf(preview.deck.template)}
                deckTitle={preview.deck.title}
                index={preview.index}
                total={preview.deck.slides.length}
              />
            </div>
            <div className="flex items-center justify-between">
              <Button variant="outline" size="sm" disabled={preview.index === 0} onClick={() => setPreview({ ...preview, index: preview.index - 1 })}>
                <ChevronLeft className="h-4 w-4" /> Previous
              </Button>
              <span className="text-sm text-muted">{preview.index + 1} / {preview.deck.slides.length}</span>
              <Button variant="outline" size="sm" disabled={preview.index >= preview.deck.slides.length - 1} onClick={() => setPreview({ ...preview, index: preview.index + 1 })}>
                Next <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={pendingDelete !== null} onClose={() => setPendingDelete(null)} title="Delete presentation?">
        <p className="text-sm text-muted">“{pendingDelete?.title}” will be permanently removed. This cannot be undone.</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setPendingDelete(null)}>Cancel</Button>
          <Button variant="danger" onClick={confirmDelete}>Delete</Button>
        </div>
      </Modal>
    </div>
  );
}
