"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { api } from "@/lib/api";
import type { Slide, Template } from "@/lib/types";
import SlideView from "./SlideView";
import { Button, cx } from "./ui";

const FILTERS = ["All", "Business", "Creative", "Professional", "Academic"];

function coverFor(t: Template): Slide {
  return { id: `cover-${t.id}`, type: "title", title: t.name, kicker: t.cat, subtitle: t.desc };
}

/** Deux diapositives d'aperçu : une couverture et une page de contenu, avec un texte d'exemple. */
function previewSlides(t: Template): Slide[] {
  return [
    coverFor(t),
    {
      id: `body-${t.id}`,
      type: "bullets",
      title: "Key points",
      bullets: ["Clear hierarchy on every slide", "One palette and type scale throughout", "Speaker notes ready for export"],
    },
  ];
}

/** Galerie de modèles (accueil et page Modèles). Chargée depuis l'API. Aperçu et choix réels. */
export default function TemplatesShowcase({ onPick, compact = false }: { onPick?: (t: Template) => void; compact?: boolean }) {
  const [templates, setTemplates] = useState<Template[] | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("All");
  const [preview, setPreview] = useState<Template | null>(null);

  useEffect(() => {
    api<Template[]>("/templates")
      .then(setTemplates)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not load templates"));
  }, []);

  useEffect(() => {
    if (!preview) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreview(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [preview]);

  if (error) return <p className="py-10 text-center text-sm text-danger">{error}</p>;
  if (!templates) return <p className="py-10 text-center text-sm text-muted">Loading templates…</p>;

  const visible = filter === "All" ? templates : templates.filter((t) => t.cat === filter);

  return (
    <div>
      <div className="mb-6 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className={cx(
              "rounded-full border px-4 py-1.5 text-sm font-semibold transition",
              filter === f ? "border-transparent bg-brand text-ink" : "border-border bg-surface text-muted hover:text-text",
            )}
          >
            {f}
          </button>
        ))}
      </div>

      <div
        className={cx(
          "grid gap-6",
          compact
            ? "sm:grid-cols-2 lg:grid-cols-4"
            : visible.length % 4 === 0
              ? "sm:grid-cols-2 xl:grid-cols-4"
              : "mx-auto max-w-3xl sm:grid-cols-2",
        )}
      >
        {visible.map((t, i) => (
          <div
            key={t.id}
            className="rv tilt group overflow-hidden rounded-2xl border border-border bg-surface shadow-soft"
            style={{ ["--d" as string]: `${(i % 4) * 90}ms` }}
          >
            <div className="aspect-video overflow-hidden border-b border-border" aria-hidden="true">
              <SlideView slide={coverFor(t)} tpl={t} />
            </div>
            <div className="flex items-start justify-between gap-3 p-4">
              <div>
                <h3 className="text-base">{t.name}</h3>
                <p className="mt-1 text-sm text-muted">{t.desc}</p>
              </div>
              <div className="flex shrink-0 gap-2">
                <button
                  type="button"
                  onClick={() => setPreview(t)}
                  aria-label={`Preview ${t.name}`}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-bold text-text hover:border-primary/60"
                >
                  Preview
                </button>
                {onPick && (
                  <button
                    type="button"
                    onClick={() => onPick(t)}
                    className="rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-bold text-accent hover:bg-primary/20"
                  >
                    Use
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {preview && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4" style={{ margin: 0 }}>
          <div className="fade-up absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setPreview(null)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${preview.name} preview`}
            className="fade-up relative w-full max-w-3xl overflow-hidden rounded-card-lg border border-border bg-surface shadow-lift"
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-3">
              <p className="font-display font-bold">{preview.name}</p>
              <button
                type="button"
                onClick={() => setPreview(null)}
                aria-label="Close preview"
                className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3 bg-bg p-4 sm:grid-cols-2">
              {previewSlides(preview).map((s) => (
                <div key={s.id} className="aspect-video overflow-hidden rounded-xl border border-border">
                  <SlideView slide={s} tpl={preview} />
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-accent">{preview.cat}</p>
                <p className="mt-1 text-sm text-muted">{preview.desc}</p>
              </div>
              {onPick ? (
                <Button onClick={() => { onPick(preview); setPreview(null); }}>Use this template</Button>
              ) : (
                <Link href="/signup"><Button>Create with this template</Button></Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
