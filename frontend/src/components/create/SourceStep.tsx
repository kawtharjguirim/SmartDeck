"use client";

import { ArrowRight, ChevronRight, FileText, Lightbulb, LayoutGrid, Loader2, Pencil, Sparkles, Upload, X, Check, AlertTriangle } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import SlideView from "@/components/SlideView";
import { cx } from "@/components/ui";
import type { SourceFileResult, Template } from "@/lib/types";

export type SourceTab = "describe" | "upload" | "template" | "paste";

export const IDEA_LIMIT = 500;
export const PASTE_LIMIT = 20000;
export const ACCEPT = /\.(pdf|txt|md|png|jpe?g)$/i;

const TABS: { key: SourceTab; label: string; icon: typeof Pencil }[] = [
  { key: "describe", label: "Describe your idea", icon: Pencil },
  { key: "upload", label: "Upload a document", icon: Upload },
  { key: "template", label: "Use a template", icon: LayoutGrid },
  { key: "paste", label: "Paste your content", icon: FileText },
];

interface Props {
  tab: SourceTab;
  onTab: (tab: SourceTab) => void;
  idea: string;
  onIdea: (value: string) => void;
  pasted: string;
  onPasted: (value: string) => void;
  files: SourceFileResult[];
  uploading: boolean;
  onUpload: (list: FileList | null) => void;
  onRemoveFile: (name: string) => void;
  templates: Template[];
  template: string;
  onTemplate: (id: string) => void;
  samples: string[];
  canContinue: boolean;
  onNext: () => void;
}

export default function SourceStep(p: Props) {
  const [sample, setSample] = useState(0);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const trySample = () => {
    if (p.samples.length === 0) return;
    p.onIdea(p.samples[sample % p.samples.length]);
    setSample((s) => s + 1);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    p.onUpload(e.dataTransfer.files);
  };

  return (
    <div>
      {/* Onglets de source */}
      <div role="tablist" aria-label="Source" className="flex flex-wrap gap-2">
        {TABS.map((t) => {
          const active = p.tab === t.key;
          return (
            <button
              key={t.key}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => p.onTab(t.key)}
              className={cx(
                "lift flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition",
                active ? "border-primary bg-primary/10 text-accent shadow-soft" : "border-transparent text-text hover:border-border hover:bg-surface-2",
              )}
            >
              <t.icon className={cx("h-4 w-4", active ? "text-primary" : "text-muted")} />
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="mt-5" role="tabpanel">
        {p.tab === "describe" && (
          <>
            <div className="relative rounded-2xl border border-border bg-bg/60 p-4 transition focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15">
              <Sparkles className="absolute left-4 top-4 h-4 w-4 text-primary" />
              <textarea
                value={p.idea}
                maxLength={IDEA_LIMIT}
                rows={5}
                onChange={(e) => p.onIdea(e.target.value)}
                placeholder="e.g. Create a presentation about renewable energy in Tunisia..."
                aria-label="Describe your idea"
                className="w-full resize-none bg-transparent pl-7 text-[15px] placeholder:italic placeholder:text-muted/80 focus:outline-none"
              />
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
              <p className="flex items-center gap-2 text-muted">
                <Lightbulb className="h-4 w-4 text-primary" /> Need inspiration?
                <button type="button" onClick={trySample} className="inline-flex items-center gap-0.5 font-semibold text-primary hover:underline">
                  Try a sample topic <ChevronRight className="h-4 w-4" />
                </button>
              </p>
              <span className="text-xs text-muted">{p.idea.length} / {IDEA_LIMIT}</span>
            </div>
          </>
        )}

        {p.tab === "upload" && (
          <div className="space-y-4">
            <div
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()}
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={cx(
                "flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition",
                dragging ? "border-primary bg-primary/5" : "border-border hover:border-primary/60",
              )}
            >
              <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand text-ink shadow-lift">
                {p.uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
              </span>
              <p className="font-semibold">Drop your documents here, or click to browse</p>
              <p className="mt-1 text-sm text-muted">PDF, TXT, Markdown or images · up to 10 files · 5 MB each</p>
              <input
                ref={inputRef}
                type="file"
                multiple
                accept=".pdf,.txt,.md,.png,.jpg,.jpeg"
                className="hidden"
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => { p.onUpload(e.target.files); e.target.value = ""; }}
              />
            </div>
            {p.files.length > 0 && (
              <ul className="grid gap-2 sm:grid-cols-2">
                {p.files.map((f) => (
                  <li key={f.name} className="fade-up flex items-center justify-between gap-3 rounded-xl bg-surface-2 px-3 py-2.5 text-sm">
                    <span className="flex min-w-0 items-center gap-2">
                      <FileText className="h-4 w-4 shrink-0 text-accent" />
                      <span className="truncate">{f.name}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      {f.error ? (
                        <span title={f.error} className="flex items-center gap-1 text-xs text-warn"><AlertTriangle className="h-3.5 w-3.5" /> Skipped</span>
                      ) : (
                        <span className="flex items-center gap-1 text-xs text-success"><Check className="h-3.5 w-3.5" /> {f.chars.toLocaleString()} chars</span>
                      )}
                      <button type="button" onClick={() => p.onRemoveFile(f.name)} aria-label={`Remove ${f.name}`} className="text-muted hover:text-danger">
                        <X className="h-4 w-4" />
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {p.tab === "template" && (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {p.templates.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => p.onTemplate(t.id)}
                aria-pressed={p.template === t.id}
                className={cx(
                  "lift overflow-hidden rounded-xl border-2 text-left transition",
                  p.template === t.id ? "border-primary shadow-soft" : "border-transparent hover:border-border",
                )}
              >
                <div className="aspect-video">
                  <SlideView slide={{ id: `pick-${t.id}`, type: "title", title: t.name }} tpl={t} />
                </div>
                <p className="truncate bg-surface px-2 py-1.5 text-xs font-semibold">{t.name}</p>
              </button>
            ))}
          </div>
        )}

        {p.tab === "paste" && (
          <>
            <textarea
              value={p.pasted}
              maxLength={PASTE_LIMIT}
              rows={10}
              onChange={(e) => p.onPasted(e.target.value)}
              placeholder="Paste notes, an outline, an article or any text the slides should be based on..."
              aria-label="Paste your content"
              className="w-full resize-y rounded-2xl border border-border bg-bg/60 p-4 text-[15px] placeholder:text-muted/80 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15"
            />
            <p className="mt-2 text-right text-xs text-muted">{p.pasted.length.toLocaleString()} / {PASTE_LIMIT.toLocaleString()}</p>
          </>
        )}
      </div>

      <div className="mt-6 flex items-center justify-end gap-4">
        {!p.canContinue && <p className="text-sm text-muted">Describe your idea, paste content or add a document to continue.</p>}
        <button
          type="button"
          onClick={p.onNext}
          disabled={!p.canContinue}
          className="lift inline-flex h-12 items-center gap-2 rounded-full bg-brand px-7 font-semibold text-ink shadow-glow disabled:cursor-not-allowed disabled:opacity-50"
        >
          Next step <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
