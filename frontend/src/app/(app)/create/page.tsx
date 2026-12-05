"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { ArrowLeft, ArrowRight, Check, FileText, Sparkles, Upload, X } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/lib/toast";
import type { Deck, GenerateConfig, Lang, Template } from "@/lib/types";
import SlideView from "@/components/SlideView";
import { Button, Card, Field, Input, Select, Toggle, cx } from "@/components/ui";
import { SAMPLE_TEMPLATE } from "@/lib/samples";

const STEPS = ["Sources", "Configure", "Generate"];
const STYLES = ["Professional", "Creative", "Academic", "Minimal"];
const AUDIENCES = ["Executives", "Students", "Clients", "Investors", "Researchers", "General public", "Team members"];
const OBJECTIVES = ["Inform", "Persuade", "Train", "Sell"];
const LANGS: { value: Lang; label: string }[] = [
  { value: "en", label: "English" },
  { value: "fr", label: "Français" },
  { value: "ar", label: "العربية" },
];
const PHASES = ["Reading your sources", "Structuring the narrative", "Designing slides", "Writing speaker notes"];
const ACCEPT = /\.(pdf|txt|md|png|jpe?g)$/i;

type Settings = Omit<GenerateConfig, "files" | "text">;

export default function CreatePage() {
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState(0);
  const [files, setFiles] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [cfg, setCfg] = useState<Settings>({
    title: "", lang: "en", template: "corporate", slides: 10, style: "Professional",
    audience: "Executives", objective: "Inform", notes: true, charts: true,
  });
  const [presetTemplate, setPresetTemplate] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Template[]>("/templates").then(setTemplates).catch(() => undefined);
    setPresetTemplate(new URLSearchParams(window.location.search).get("template"));
  }, []);

  useEffect(() => {
    if (!user) return;
    setCfg((c) => ({
      ...c,
      lang: user.settings.defLang,
      slides: user.settings.defSlides,
      template: presetTemplate ?? user.settings.defTpl,
    }));
  }, [user, presetTemplate]);

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => setCfg((c) => ({ ...c, [key]: value }));
  const tpl = templates.find((t) => t.id === cfg.template) ?? SAMPLE_TEMPLATE;

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const names = Array.from(list)
      .filter((f) => ACCEPT.test(f.name))
      .map((f) => f.name)
      .filter((n) => !files.includes(n));
    const rejected = list.length - names.length;
    if (rejected > 0) toast("Some files were skipped (PDF, TXT, MD, PNG, JPG only)", "error");
    setFiles((current) => [...current, ...names].slice(0, 10));
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    addFiles(e.dataTransfer.files);
  };

  const generate = async () => {
    setError("");
    setBusy(true);
    setPhase(0);
    const timer = setInterval(() => setPhase((p) => Math.min(p + 1, PHASES.length - 1)), 700);
    try {
      const deck = await api<Deck>("/decks/generate", {
        method: "POST",
        json: { ...cfg, title: cfg.title.trim(), files, text: "" },
      });
      clearInterval(timer);
      setPhase(PHASES.length - 1);
      toast("Presentation generated");
      router.push(`/editor/${deck.id}`);
    } catch (e) {
      clearInterval(timer);
      setBusy(false);
      setError(e instanceof Error ? e.message : "Generation failed");
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div>
        <p className="text-sm text-muted">New presentation</p>
        <h1 className="mt-1 text-3xl md:text-4xl">Create in three steps</h1>
      </div>

      <ol className="flex items-center gap-3">
        {STEPS.map((label, i) => (
          <li key={label} className="flex flex-1 items-center gap-3">
            <button
              onClick={() => i < step && setStep(i)}
              disabled={i > step}
              className={cx(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold transition",
                i <= step ? "bg-brand text-ink" : "bg-surface-2 text-muted",
              )}
              aria-label={`Step ${i + 1}: ${label}`}
            >
              {i < step ? <Check className="h-4 w-4" /> : i + 1}
            </button>
            <span className={cx("hidden text-sm font-semibold sm:block", i <= step ? "text-text" : "text-muted")}>{label}</span>
            {i < STEPS.length - 1 && <span className="h-px flex-1 bg-border" />}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <Card className="space-y-6">
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()}
            className={cx(
              "magnetic flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-14 text-center transition",
              dragging ? "border-primary bg-primary/5 scale-[1.01]" : "border-border hover:border-primary/60",
            )}
          >
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand text-ink shadow-lift">
              <Upload className="h-6 w-6" />
            </div>
            <p className="font-semibold">Drop your documents here, or click to browse</p>
            <p className="mt-1 text-sm text-muted">PDF, TXT, Markdown or images · up to 10 files</p>
            <input ref={inputRef} type="file" multiple accept=".pdf,.txt,.md,.png,.jpg,.jpeg" className="hidden" onChange={(e) => addFiles(e.target.files)} />
          </div>

          {files.length > 0 && (
            <ul className="grid gap-2 sm:grid-cols-2">
              {files.map((name) => (
                <li key={name} className="slide-in flex items-center justify-between gap-3 rounded-xl bg-surface-2 px-3 py-2.5 text-sm">
                  <span className="flex min-w-0 items-center gap-2"><FileText className="h-4 w-4 shrink-0 text-accent" /><span className="truncate">{name}</span></span>
                  <button onClick={() => setFiles((f) => f.filter((n) => n !== name))} aria-label={`Remove ${name}`} className="text-muted hover:text-danger">
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted">In this prototype, sources are recorded by name and the content is generated from your settings.</p>

          <div className="flex justify-between">
            <Button variant="ghost" onClick={() => setStep(1)}>Skip, start from a topic</Button>
            <Button onClick={() => setStep(1)}>Next <ArrowRight className="h-4 w-4" /></Button>
          </div>
        </Card>
      )}

      {step === 1 && (
        <Card className="space-y-7">
          <div className="grid gap-5 md:grid-cols-2">
            <Field label="Presentation title">
              <Input value={cfg.title} onChange={(e) => set("title", e.target.value)} placeholder="Q3 Growth Strategy" maxLength={120} />
            </Field>
            <Field label={`Number of slides: ${cfg.slides}`} hint="Between 5 and 30 slides.">
              <input type="range" min={5} max={30} value={cfg.slides} onChange={(e) => set("slides", Number(e.target.value))} className="mt-3 w-full accent-[rgb(var(--primary))]" aria-label="Number of slides" />
            </Field>
            <Field label="Language">
              <Select value={cfg.lang} onChange={(e) => set("lang", e.target.value as Lang)}>
                {LANGS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
              </Select>
            </Field>
            <Field label="Style">
              <Select value={cfg.style} onChange={(e) => set("style", e.target.value)}>
                {STYLES.map((s) => <option key={s}>{s}</option>)}
              </Select>
            </Field>
            <Field label="Audience">
              <Select value={cfg.audience} onChange={(e) => set("audience", e.target.value)}>
                {AUDIENCES.map((s) => <option key={s}>{s}</option>)}
              </Select>
            </Field>
            <Field label="Objective">
              <Select value={cfg.objective} onChange={(e) => set("objective", e.target.value)}>
                {OBJECTIVES.map((s) => <option key={s}>{s}</option>)}
              </Select>
            </Field>
          </div>

          <div className="flex flex-wrap gap-6">
            <div className="flex items-center gap-3 text-sm font-semibold"><Toggle label="Speaker notes" checked={cfg.notes} onChange={(v) => set("notes", v)} /> Speaker notes</div>
            <div className="flex items-center gap-3 text-sm font-semibold"><Toggle label="Charts" checked={cfg.charts} onChange={(v) => set("charts", v)} /> Charts</div>
          </div>

          <div>
            <p className="mb-3 text-sm font-semibold">Template</p>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {templates.map((t) => (
                <button
                  key={t.id}
                  onClick={() => set("template", t.id)}
                  aria-pressed={cfg.template === t.id}
                  className={cx(
                    "overflow-hidden rounded-xl border-2 text-left transition",
                    cfg.template === t.id ? "border-primary shadow-soft" : "border-transparent hover:border-border",
                  )}
                >
                  <div className="aspect-video">
                    <SlideView slide={{ id: `pick-${t.id}`, type: "title", title: t.name }} tpl={t} />
                  </div>
                  <p className="truncate bg-surface px-2 py-1.5 text-xs font-semibold">{t.name}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-between">
            <Button variant="ghost" onClick={() => setStep(0)}><ArrowLeft className="h-4 w-4" /> Back</Button>
            <Button onClick={() => setStep(2)}>Next <ArrowRight className="h-4 w-4" /></Button>
          </div>
        </Card>
      )}

      {step === 2 && (
        <Card className="space-y-6">
          <div className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
            {[
              ["Title", cfg.title.trim() || "Untitled presentation"],
              ["Template", tpl.name],
              ["Slides", String(cfg.slides)],
              ["Language", LANGS.find((l) => l.value === cfg.lang)?.label ?? cfg.lang],
              ["Audience", cfg.audience],
              ["Objective", cfg.objective],
              ["Sources", files.length ? `${files.length} file(s)` : "None (topic only)"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-border py-2">
                <span className="text-muted">{k}</span>
                <span className="truncate font-semibold">{v}</span>
              </div>
            ))}
          </div>

          {busy ? (
            <div className="space-y-4">
              <div className="h-2 overflow-hidden rounded-full bg-surface-2">
                <div className="h-full rounded-full bg-brand transition-all duration-700" style={{ width: `${((phase + 1) / PHASES.length) * 100}%` }} />
              </div>
              <ul className="space-y-2 text-sm">
                {PHASES.map((p, i) => (
                  <li key={p} className={cx("flex items-center gap-2", i > phase ? "text-muted" : "text-text")}>
                    {i < phase ? <Check className="h-4 w-4 text-success" /> : <span className={cx("h-4 w-4 rounded-full border-2 border-primary", i === phase && "spin-slow border-t-transparent")} />}
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <Button size="lg" className="w-full" onClick={generate}>
              <Sparkles className="h-5 w-5" /> Generate presentation
            </Button>
          )}
          {error && <p role="alert" className="rounded-xl bg-danger/10 px-4 py-2.5 text-sm text-danger">{error}</p>}

          {!busy && (
            <div className="flex justify-between">
              <Button variant="ghost" onClick={() => setStep(1)}><ArrowLeft className="h-4 w-4" /> Back</Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
