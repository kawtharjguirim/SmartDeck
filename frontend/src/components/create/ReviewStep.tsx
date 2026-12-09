"use client";

import { ArrowLeft, Cpu, Loader2, Sparkles, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui";
import type { AiStatus, Template } from "@/lib/types";
import { LANGS, type Settings } from "./ConfigStep";
import CollaborateSection, { type CollabState } from "./CollaborateSection";

interface Props {
  cfg: Settings;
  template?: Template;
  sourceLabel: string;
  ai: AiStatus | null;
  busy: boolean;
  error: string;
  collab: CollabState;
  onCollab: (next: CollabState) => void;
  onBack: () => void;
  onGenerate: () => void;
}

export function AiBadge({ ai }: { ai: AiStatus | null }) {
  if (ai === null) {
    return <span className="inline-flex items-center gap-2 rounded-full bg-surface-2 px-3 py-1.5 text-xs font-semibold text-muted">Checking local model…</span>;
  }
  if (ai.reachable && ai.installed) {
    return (
      <span className="inline-flex items-center gap-2 rounded-full bg-success/15 px-3 py-1.5 text-xs font-semibold text-success">
        <span className="h-2 w-2 rounded-full bg-success" /> Local model ready · {ai.model}
      </span>
    );
  }
  if (ai.reachable) {
    return (
      <span className="inline-flex items-center gap-2 rounded-full bg-warn/15 px-3 py-1.5 text-xs font-semibold text-accent">
        <AlertTriangle className="h-3.5 w-3.5" /> {ai.model} is not installed · run ollama pull {ai.model}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-warn/15 px-3 py-1.5 text-xs font-semibold text-accent">
      <AlertTriangle className="h-3.5 w-3.5" /> Ollama is offline · the template engine will be used
    </span>
  );
}

export default function ReviewStep({ cfg, template, sourceLabel, ai, busy, error, collab, onCollab, onBack, onGenerate }: Props) {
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
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 border-b border-border py-2.5">
            <span className="text-muted">{k}</span>
            <span className="truncate font-semibold">{v}</span>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <AiBadge ai={ai} />
        <span className="flex items-center gap-2 text-xs text-muted"><Cpu className="h-3.5 w-3.5" /> Runs on this computer, no data leaves it</span>
      </div>

      {!busy && <CollaborateSection value={collab} onChange={onCollab} />}

      {busy ? (
        <div className="flex items-center gap-4 rounded-2xl bg-primary/10 px-5 py-4">
          <Loader2 className="h-5 w-5 shrink-0 animate-spin text-accent" />
          <div>
            <p className="font-semibold">Writing your presentation with {ai?.model ?? "the local model"}…</p>
            <p className="text-sm text-muted">This can take one to three minutes on a CPU. Keep this page open.</p>
          </div>
        </div>
      ) : (
        <Button size="lg" className="w-full" onClick={onGenerate}>
          <Sparkles className="h-5 w-5" /> Generate presentation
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
