"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import SlideView from "@/components/SlideView";
import { Field, Input, Select, Toggle, cx } from "@/components/ui";
import type { GenerateConfig, Lang, Template } from "@/lib/types";

export type Settings = Omit<GenerateConfig, "files" | "text">;

export const STYLES = ["Professional", "Creative", "Academic", "Minimal"];
export const AUDIENCES = ["Executives", "Students", "Clients", "Investors", "Researchers", "General public", "Team members"];
export const OBJECTIVES = ["Inform", "Persuade", "Train", "Sell"];
export const LANGS: { value: Lang; label: string }[] = [
  { value: "en", label: "English" },
  { value: "fr", label: "Français" },
  { value: "ar", label: "العربية" },
];

interface Props {
  cfg: Settings;
  onChange: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  templates: Template[];
  onBack: () => void;
  onNext: () => void;
}

export default function ConfigStep({ cfg, onChange, templates, onBack, onNext }: Props) {
  return (
    <div className="space-y-7">
      <div className="grid gap-5 md:grid-cols-2">
        <Field label="Presentation title" hint="Leave empty to let the model propose one.">
          <Input value={cfg.title} onChange={(e) => onChange("title", e.target.value)} placeholder="Q3 Growth Strategy" maxLength={120} />
        </Field>
        <Field label={`Number of slides: ${cfg.slides}`} hint="Between 5 and 30 slides.">
          <input
            type="range"
            min={5}
            max={30}
            value={cfg.slides}
            onChange={(e) => onChange("slides", Number(e.target.value))}
            className="mt-3 w-full accent-[rgb(var(--primary))]"
            aria-label="Number of slides"
          />
        </Field>
        <Field label="Language">
          <Select value={cfg.lang} onChange={(e) => onChange("lang", e.target.value as Lang)}>
            {LANGS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
          </Select>
        </Field>
        <Field label="Style">
          <Select value={cfg.style} onChange={(e) => onChange("style", e.target.value)}>
            {STYLES.map((s) => <option key={s}>{s}</option>)}
          </Select>
        </Field>
        <Field label="Audience">
          <Select value={cfg.audience} onChange={(e) => onChange("audience", e.target.value)}>
            {AUDIENCES.map((s) => <option key={s}>{s}</option>)}
          </Select>
        </Field>
        <Field label="Objective">
          <Select value={cfg.objective} onChange={(e) => onChange("objective", e.target.value)}>
            {OBJECTIVES.map((s) => <option key={s}>{s}</option>)}
          </Select>
        </Field>
      </div>

      <div className="flex flex-wrap gap-8">
        <div className="flex items-center gap-3 text-sm font-semibold">
          <Toggle label="Speaker notes" checked={cfg.notes} onChange={(v) => onChange("notes", v)} /> Speaker notes
        </div>
        <div className="flex items-center gap-3 text-sm font-semibold">
          <Toggle label="Charts and statistics" checked={cfg.charts} onChange={(v) => onChange("charts", v)} /> Charts and statistics
        </div>
      </div>

      <div>
        <p className="mb-3 text-sm font-semibold">Template</p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {templates.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChange("template", t.id)}
              aria-pressed={cfg.template === t.id}
              className={cx(
                "lift overflow-hidden rounded-xl border-2 text-left transition",
                cfg.template === t.id ? "border-primary shadow-soft" : "border-transparent hover:border-border",
              )}
            >
              <div className="aspect-video">
                <SlideView slide={{ id: `cfg-${t.id}`, type: "title", title: t.name }} tpl={t} />
              </div>
              <p className="truncate bg-surface px-2 py-1.5 text-xs font-semibold">{t.name}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="flex justify-between">
        <button type="button" onClick={onBack} className="inline-flex h-11 items-center gap-2 rounded-xl px-4 font-semibold text-muted hover:bg-surface-2 hover:text-text">
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <button type="button" onClick={onNext} className="lift inline-flex h-12 items-center gap-2 rounded-full bg-brand px-7 font-semibold text-ink shadow-glow">
          Next step <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
