"use client";

import { ArrowLeft, Cpu, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui";
import type { AiStatus, Template } from "@/lib/types";
import { LANGS, type Settings } from "./ConfigStep";

interface Props {
  cfg: Settings;
  template?: Template;
  sourceLabel: string;
  ai: AiStatus | null;
  busy: boolean;
  error: string;
  onBack: () => void;
  onGenerate: () => void;
}

export default function ReviewStep({ cfg, template, sourceLabel, ai, busy, error, onBack, onGenerate }: Props) {
  const rows: [string, string][] = [
    ["Title", cfg.title.trim() || "Proposed by the model"],
    ["Template", template?.name ?? cfg.template],
    ["Slides", String(cfg.slides)],
    ["Language", LANGS.find((l) => l.value === cfg.lang)?.label ?? cfg.lang],
    ["Audience", cfg.audience],
    ["Objective", cfg.objective],
    ["Style", cfg.style],
    ["Source", sourceLabel],
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2">
        {rows.map(([k, v], i) => (
          <div
            key={k}
            className="fade-up flex justify-between gap-4 border-b border-border py-2.5"
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <span className="text-muted">{k}</span>
            <span className="truncate font-semibold">{v}</span>
          </div>
        ))}
      </div>

      <p className="flex items-center gap-2 text-xs text-muted"><Cpu className="h-3.5 w-3.5" /> Runs on this computer, no data leaves it</p>

      {busy ? (
        <div className="fade-up flex items-center gap-4 rounded-2xl bg-primary/10 px-5 py-4">
          <Loader2 className="h-5 w-5 shrink-0 animate-spin text-accent" />
          <div>
            <p className="font-semibold">Writing your presentation with {ai?.model ?? "the local model"}…</p>
            <p className="text-sm text-muted">This can take one to three minutes on a CPU. Keep this page open.</p>
          </div>
        </div>
      ) : (
        <Button size="lg" className="group w-full transition hover:scale-[1.01] active:scale-[0.99]" onClick={onGenerate}>
          <Sparkles className="h-5 w-5 transition group-hover:rotate-12 group-hover:scale-110" /> Generate presentation
        </Button>
      )}

      {error && <p role="alert" className="rounded-xl bg-danger/10 px-4 py-2.5 text-sm text-danger">{error}</p>}

      {!busy && (
        <div className="flex justify-between">
          <button type="button" onClick={onBack} className="inline-flex h-11 items-center gap-2 rounded-xl px-4 font-semibold text-muted hover:bg-surface-2 hover:text-text">
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
        </div>
      )}
    </div>
  );
}
