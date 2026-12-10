"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Check, Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/lib/toast";
import type { AiStatus, Deck, GenerateConfig, SourceFileResult, Template } from "@/lib/types";
import { Card } from "@/components/ui";
import { SAMPLE_TEMPLATE } from "@/lib/samples";
import SourceStep, { ACCEPT, type SourceTab } from "@/components/create/SourceStep";
import ConfigStep, { type Settings } from "@/components/create/ConfigStep";
import ReviewStep from "@/components/create/ReviewStep";
import SidePanels from "@/components/create/SidePanels";
import PopularTemplates from "@/components/create/PopularTemplates";

const STEPS = ["Source", "Configure", "Generate"];
const SAMPLE_TOPICS = [
  "Create a presentation about renewable energy in Tunisia",
  "Quarterly sales review for a small retail team, with three growth levers",
  "Onboarding deck for new engineers joining a remote product team",
  "Introduction to machine learning for first-year university students",
];
const TEXT_LIMIT = 20000;

type GenerateResult = Deck & { engine?: string };

export default function CreatePage() {
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();

  const [step, setStep] = useState(0);
  const [tab, setTab] = useState<SourceTab>("describe");
  const [idea, setIdea] = useState("");
  const [pasted, setPasted] = useState("");
  const [files, setFiles] = useState<SourceFileResult[]>([]);
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [presetTemplate, setPresetTemplate] = useState<string | null>(null);
  const [ai, setAi] = useState<AiStatus | null>(null);
  const [cfg, setCfg] = useState<Settings>({
    title: "", lang: "en", template: "corporate", slides: 10, style: "Professional",
    audience: "Executives", objective: "Inform", notes: true, charts: true,
  });
  const [busy, setBusy] = useState(false);
  const [blankBusy, setBlankBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Template[]>("/templates").then(setTemplates).catch(() => undefined);
    api<AiStatus>("/ai/status")
      .then(setAi)
      .catch(() => setAi({
        enabled: false, model: "", vision_model: "", embed_model: "",
        reachable: false, installed: false, vision_installed: false, embed_installed: false, models: [],
      }));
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

  const canContinue = useMemo(() => {
    switch (tab) {
      case "describe": return idea.trim().length > 0;
      case "paste": return pasted.trim().length > 0;
      case "upload": return files.some((f) => !f.error);
      case "template": return true;
    }
  }, [tab, idea, pasted, files]);

  const sourceLabel = useMemo(() => {
    switch (tab) {
      case "describe": return "Your idea";
      case "paste": return "Pasted content";
      case "upload": return `${files.length} document${files.length > 1 ? "s" : ""}`;
      case "template": return "Template only";
    }
  }, [tab, files.length]);

  const onUpload = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    const room = 10 - files.length;
    const picked = Array.from(list).slice(0, Math.max(room, 0));
    const valid = picked.filter((f) => ACCEPT.test(f.name));
    if (picked.length - valid.length > 0) toast("Some files were skipped (PDF, TXT, MD, PNG, JPG only)", "error");
    if (valid.length === 0) return;
    setUploading(true);
    for (const file of valid) {
      const form = new FormData();
      form.append("files", file);
      try {
        const res = await api<{ files: SourceFileResult[]; text: string }>("/ai/extract", { method: "POST", body: form });
        setFiles((current) => [...current, ...res.files]);
        setTexts((current) => ({ ...current, [file.name]: res.text }));
        const failed = res.files.find((item) => item.error);
        if (failed?.error) toast(failed.error, "error");
      } catch (e) {
        toast(e instanceof Error ? e.message : "Upload failed", "error");
      }
    }
    setUploading(false);
  };

  const removeFile = (name: string) => {
    setFiles((current) => current.filter((f) => f.name !== name));
    setTexts((current) => {
      const next = { ...current };
      delete next[name];
      return next;
    });
  };

  const buildText = () => {
    let parts: string[] = [];
    if (tab === "describe") parts = [idea.trim()];
    if (tab === "paste") parts = [pasted.trim()];
    if (tab === "upload") parts = files.filter((f) => !f.error).map((f) => texts[f.name] ?? "").filter(Boolean);
    return parts.join("\n\n").slice(0, TEXT_LIMIT);
  };

  const generate = async () => {
    setError("");
    setBusy(true);
    try {
      const deck = await api<GenerateResult>("/decks/generate", {
        method: "POST",
        json: {
          ...cfg,
          title: cfg.title.trim(),
          files: tab === "upload" ? files.map((f) => f.name) : [],
          text: buildText(),
        },
      });
      if (deck.engine?.startsWith("ollama")) {
        toast(`Written by the local model ${deck.engine.replace("ollama:", "")}`);
      } else {
        toast("Ollama unavailable, generated with the template engine", "error");
      }
      router.push(`/editor/${deck.id}`);
    } catch (e) {
      setBusy(false);
      setError(e instanceof Error ? e.message : "Generation failed");
    }
  };

  const createBlank = async () => {
    setBlankBusy(true);
    try {
      const deck = await api<Deck>("/decks/blank", { method: "POST" });
      router.push(`/editor/${deck.id}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not create the deck", "error");
      setBlankBusy(false);
    }
  };

  const pickTemplate = (id: string) => {
    set("template", id);
    setStep(1);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      {/* Hero */}
      <section className="fade-up relative grid items-center gap-8 overflow-hidden rounded-3xl border border-border bg-surface p-7 shadow-soft md:grid-cols-[1.1fr_0.9fr] md:p-10">
        <span aria-hidden className="halo -left-16 -top-16 h-56 w-56 bg-primary/25" />
        <div className="relative">
          <p className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-accent">
            <Sparkles className="h-3.5 w-3.5" /> New presentation
          </p>
          <h1 className="mt-4 text-4xl leading-tight md:text-5xl">
            Create in{" "}
            <span
              className="bg-gradient-to-r from-primary via-accent to-rose bg-clip-text font-serif italic text-transparent"
              style={{ backgroundSize: "200% 200%", animation: "gradShift 6s ease-in-out infinite" }}
            >
              three
            </span>{" "}
            steps
          </h1>
          <p className="mt-3 max-w-md text-muted">Turn your ideas into stunning presentations with AI</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {["Pick a source", "Tune the look", "Generate"].map((t, i) => (
              <span
                key={t}
                className="fade-up rounded-full border border-border bg-surface-2 px-3 py-1 text-xs font-semibold text-muted transition hover:-translate-y-0.5 hover:border-primary hover:text-text"
                style={{ animationDelay: `${300 + i * 120}ms` }}
              >
                {i + 1}. {t}
              </span>
            ))}
          </div>
        </div>

        {/* Illustration : cartes empilées */}
        <div aria-hidden className="relative mx-auto hidden h-56 w-full max-w-sm md:block">
          <div className="float absolute left-2 top-6 h-40 w-64 -rotate-6 rounded-2xl bg-rose/50 shadow-soft" />
          <div className="float absolute left-10 top-3 h-40 w-64 rotate-3 rounded-2xl bg-peach/70 shadow-soft" style={{ animationDelay: "0.4s" }} />
          <div className="float absolute left-16 top-10 flex h-40 w-64 flex-col justify-between rounded-2xl bg-surface p-4 shadow-lift" style={{ animationDelay: "0.8s" }}>
            <span className="h-2.5 w-20 rounded-full bg-primary/70" />
            <span className="h-2 w-full rounded-full bg-surface-2" />
            <span className="h-2 w-4/5 rounded-full bg-surface-2" />
            <span className="h-2 w-3/5 rounded-full bg-surface-2" />
          </div>
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          {/* Stepper */}
          <ol className="flex items-center gap-3">
            {STEPS.map((label, i) => (
              <li key={label} className="flex flex-1 items-center gap-3">
                <button
                  type="button"
                  onClick={() => i < step && setStep(i)}
                  disabled={i > step}
                  className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold transition-all duration-300 ${
                    i <= step ? "bg-brand text-ink" : "bg-surface-2 text-muted"
                  } ${i === step ? "scale-110 shadow-lift" : ""} ${i < step ? "cursor-pointer hover:scale-105" : ""}`}
                  aria-label={`Step ${i + 1}: ${label}`}
                >
                  {i === step && (
                    <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-primary/40" />
                  )}
                  <span className="relative">{i < step ? <Check className="h-4 w-4" /> : i + 1}</span>
                </button>
                <span className={`hidden text-sm font-semibold transition-colors sm:block ${i <= step ? "text-text" : "text-muted"}`}>{label}</span>
                {i < STEPS.length - 1 && (
                  <span className="relative h-px flex-1 overflow-hidden bg-border">
                    <span
                      className="absolute inset-y-0 left-0 bg-gradient-to-r from-primary to-accent transition-all duration-500 ease-out"
                      style={{ width: i < step ? "100%" : "0%" }}
                    />
                  </span>
                )}
              </li>
            ))}
          </ol>

          <Card key={step} className="fade-up space-y-6">
            {step === 0 && (
              <SourceStep
                tab={tab}
                onTab={setTab}
                idea={idea}
                onIdea={setIdea}
                pasted={pasted}
                onPasted={setPasted}
                files={files}
                uploading={uploading}
                onUpload={onUpload}
                onRemoveFile={removeFile}
                templates={templates}
                template={cfg.template}
                onTemplate={(id) => set("template", id)}
                samples={SAMPLE_TOPICS}
                canContinue={canContinue}
                onNext={() => setStep(1)}
              />
            )}

            {step === 1 && (
              <ConfigStep
                cfg={cfg}
                onChange={set}
                templates={templates}
                onBack={() => setStep(0)}
                onNext={() => setStep(2)}
              />
            )}

            {step === 2 && (
              <ReviewStep
                cfg={cfg}
                template={tpl}
                sourceLabel={sourceLabel}
                ai={ai}
                busy={busy}
                error={error}
                onBack={() => setStep(1)}
                onGenerate={generate}
              />
            )}
          </Card>
        </div>

        <SidePanels
          onPdf={() => { setTab("upload"); setStep(0); }}
          onData={() => { setTab("paste"); setStep(0); }}
          onBlank={createBlank}
          blankBusy={blankBusy}
        />
      </div>

      <PopularTemplates templates={templates} selected={cfg.template} onPick={pickTemplate} />

    </div>
  );
}
