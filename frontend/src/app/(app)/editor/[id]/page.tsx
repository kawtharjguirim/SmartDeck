"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Download, Maximize2, RefreshCw, Save, Share2 } from "lucide-react";
import { api, downloadExport } from "@/lib/api";
import { SAMPLE_TEMPLATE } from "@/lib/samples";
import { useToast } from "@/lib/toast";
import type { Deck, Slide, Template } from "@/lib/types";
import AssistantPanel from "@/components/assistant/AssistantPanel";
import PresentMode from "@/components/PresentMode";
import ShareDialog from "@/components/ShareDialog";
import SlideView from "@/components/SlideView";
import { Button, Field, Input, Select, Textarea, cx } from "@/components/ui";

const EDITABLE_LISTS = ["bullets", "agenda", "chart"];

/** Zone de texte locale : la mise à jour est validée à la sortie du champ (sinon les sauts de ligne disparaissent). */
function BulletsEditor({ value, onCommit }: { value: string[]; onCommit: (items: string[]) => void }) {
  const [text, setText] = useState(value.join("\n"));
  useEffect(() => setText(value.join("\n")), [value]);
  return (
    <Field label="Bullet points" hint="One point per line.">
      <Textarea
        rows={6}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => onCommit(text.split("\n").map((s) => s.trim()).filter(Boolean))}
      />
    </Field>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-5 shadow-soft">
      <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-muted">{title}</h3>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

export default function EditorPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const [saved, setSaved] = useState<Deck | null>(null);
  const [draft, setDraft] = useState<Deck | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [presenting, setPresenting] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    api<Deck>(`/decks/${id}`)
      .then((d) => { setSaved(d); setDraft(d); })
      .catch((e: Error) => setLoadError(e.message));
    api<Template[]>("/templates").then(setTemplates).catch(() => undefined);
  }, [id]);

  const dirty = useMemo(() => {
    if (!draft || !saved) return false;
    const pick = (d: Deck) => JSON.stringify([d.title, d.template, d.status, d.slides]);
    return pick(draft) !== pick(saved);
  }, [draft, saved]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const save = useCallback(async (): Promise<Deck | null> => {
    if (!draft) return null;
    setBusy("save");
    try {
      const updated = await api<Deck>(`/decks/${draft.id}`, {
        method: "PATCH",
        json: { title: draft.title, template: draft.template, status: draft.status, slides: draft.slides },
      });
      setSaved(updated);
      toast("Changes saved");
      return updated;
    } catch (e) {
      toast(e instanceof Error ? e.message : "Save failed", "error");
      return null;
    } finally {
      setBusy(null);
    }
  }, [draft, toast]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save]);

  const exportAs = async (fmt: "pptx" | "pdf") => {
    const current = dirty ? await save() : saved;
    if (!current) return;
    setBusy(`export-${fmt}`);
    try {
      await downloadExport(current, fmt);
      toast(`${fmt.toUpperCase()} downloaded`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Export failed", "error");
    } finally {
      setBusy(null);
    }
  };

  const regenerate = async () => {
    if (!draft) return;
    if (dirty && !(await save())) return;
    setBusy("regen");
    try {
      const updated = await api<Deck>(`/decks/${draft.id}/slides/${index}/regenerate`, { method: "POST" });
      setSaved(updated);
      setDraft(updated);
      toast("Slide regenerated");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Regeneration failed", "error");
    } finally {
      setBusy(null);
    }
  };

  if (loadError) {
    return (
      <div className="space-y-4 py-16 text-center">
        <p className="text-danger">{loadError}</p>
        <Link href="/history" className="font-semibold text-accent hover:underline">Back to history</Link>
      </div>
    );
  }
  if (!draft) return <p className="py-16 text-center text-sm text-muted">Loading presentation…</p>;

  const tpl = templates.find((t) => t.id === draft.template) ?? SAMPLE_TEMPLATE;
  const slide: Slide | undefined = draft.slides[Math.min(index, draft.slides.length - 1)];
  const current = Math.min(index, draft.slides.length - 1);

  const patchDeck = (patch: Partial<Deck>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const patchSlide = (patch: Partial<Slide>) =>
    setDraft((d) => (d ? { ...d, slides: d.slides.map((s, i) => (i === current ? { ...s, ...patch } : s)) } : d));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/history" className="rounded-xl p-2 text-muted hover:bg-surface-2"><ArrowLeft className="h-4 w-4" /></Link>
        <Input
          value={draft.title}
          onChange={(e) => patchDeck({ title: e.target.value })}
          className="min-w-[200px] flex-1 text-lg font-bold md:max-w-md"
          aria-label="Presentation title"
          maxLength={120}
        />
        {dirty && <span className="rounded-full bg-warn/15 px-2.5 py-1 text-xs font-semibold text-warn">Unsaved changes</span>}
        <Select value={draft.template} onChange={(e) => patchDeck({ template: e.target.value })} className="w-44" aria-label="Template">
          {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </Select>
        <Select value={draft.status} onChange={(e) => patchDeck({ status: e.target.value as Deck["status"] })} className="w-36" aria-label="Status">
          <option value="Completed">Completed</option>
          <option value="Draft">Draft</option>
        </Select>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setSharing(true)}><Share2 className="h-4 w-4" /> Share</Button>
          <Button variant="outline" size="sm" onClick={() => setPresenting(true)}><Maximize2 className="h-4 w-4" /> Present</Button>
          <Button variant="outline" size="sm" disabled={busy !== null} onClick={() => exportAs("pptx")}><Download className="h-4 w-4" /> PPTX</Button>
          <Button variant="outline" size="sm" disabled={busy !== null} onClick={() => exportAs("pdf")}><Download className="h-4 w-4" /> PDF</Button>
          <Button size="sm" disabled={!dirty || busy !== null} onClick={save}><Save className="h-4 w-4" /> {busy === "save" ? "Saving…" : "Save"}</Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[180px_1fr_300px]">
        <aside className="order-2 flex gap-3 overflow-x-auto lg:order-1 lg:max-h-[72vh] lg:flex-col lg:overflow-y-auto lg:pr-1">
          {draft.slides.map((s, i) => (
            <button
              key={s.id + i}
              onClick={() => setIndex(i)}
              aria-label={`Slide ${i + 1}`}
              aria-current={i === current}
              className={cx(
                "w-36 shrink-0 overflow-hidden rounded-xl border-2 text-left transition lg:w-full",
                i === current ? "border-primary shadow-soft" : "border-transparent hover:border-border",
              )}
            >
              <div className="relative aspect-video">
                <SlideView slide={s} tpl={tpl} />
                <span className="absolute bottom-1.5 right-1.5 rounded bg-black/60 px-1.5 text-[10px] font-bold text-white">{i + 1}</span>
              </div>
            </button>
          ))}
        </aside>

        <section className="order-1 space-y-4 lg:order-2">
          <div className="overflow-hidden rounded-2xl border border-border bg-surface p-3 shadow-lift">
            <div className="aspect-video overflow-hidden rounded-xl">
              {slide && <SlideView slide={slide} tpl={tpl} deckTitle={draft.title} index={current} total={draft.slides.length} />}
            </div>
          </div>
          <div className="flex items-center justify-between gap-3">
            <Button variant="outline" size="sm" disabled={current === 0} onClick={() => setIndex(current - 1)}><ChevronLeft className="h-4 w-4" /> Previous</Button>
            <Button variant="soft" size="sm" disabled={busy !== null} onClick={regenerate}>
              <RefreshCw className={cx("h-4 w-4", busy === "regen" && "spin-slow")} /> Regenerate this slide
            </Button>
            <Button variant="outline" size="sm" disabled={current >= draft.slides.length - 1} onClick={() => setIndex(current + 1)}>Next <ChevronRight className="h-4 w-4" /></Button>
          </div>
        </section>

        <aside className="order-3 space-y-4">
          {slide && (
            <Panel title={`Slide ${current + 1} · ${slide.type}`}>
              <Field label="Title">
                <Input value={slide.title} onChange={(e) => patchSlide({ title: e.target.value })} />
              </Field>
              {(slide.type === "title" || slide.type === "closing") && (
                <Field label="Subtitle">
                  <Input value={slide.subtitle ?? ""} onChange={(e) => patchSlide({ subtitle: e.target.value })} />
                </Field>
              )}
              {slide.type === "quote" && (
                <>
                  <Field label="Quote">
                    <Textarea rows={3} value={slide.quote ?? ""} onChange={(e) => patchSlide({ quote: e.target.value })} />
                  </Field>
                  <Field label="Author">
                    <Input value={slide.author ?? ""} onChange={(e) => patchSlide({ author: e.target.value })} />
                  </Field>
                </>
              )}
              {EDITABLE_LISTS.includes(slide.type) && (
                <BulletsEditor value={slide.bullets ?? []} onCommit={(bullets) => patchSlide({ bullets })} />
              )}
              {!["title", "closing", "quote", ...EDITABLE_LISTS].includes(slide.type) && (
                <p className="rounded-xl bg-surface-2 p-3 text-xs text-muted">
                  This layout is structured data. Use “Regenerate this slide” to produce new content for it.
                </p>
              )}
              <Field label="Speaker notes">
                <Textarea rows={5} value={slide.notes ?? ""} onChange={(e) => patchSlide({ notes: e.target.value })} />
              </Field>
            </Panel>
          )}
        </aside>
      </div>

      <AssistantPanel
        deck={draft}
        slide={slide}
        onApply={(next) =>
          setDraft((d) => (d ? { ...d, slides: d.slides.map((s, i) => (i === current ? { ...next, id: s.id } : s)) } : d))
        }
      />

      <ShareDialog deckId={draft.id} open={sharing} onClose={() => setSharing(false)} />

      {presenting && (
        <PresentMode
          slides={draft.slides}
          tpl={tpl}
          title={draft.title}
          startIndex={current}
          onExit={(i) => { setIndex(i); setPresenting(false); }}
        />
      )}
    </div>
  );
}
