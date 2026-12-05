"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, FileText, Loader2, Play, RotateCcw } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { DEMO_TOPICS, type DemoTopic } from "@/lib/demo";
import { SAMPLE_TEMPLATE } from "@/lib/samples";
import SlideView from "./SlideView";
import { Button, cx } from "./ui";

const STEP_MS = 900;
const DONE = 5; // stages 1 à 4 = étapes en cours ; 5 = terminé
const STEPS = ["Reading", "Analysing", "Outlining", "Designing"];

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Surligne les points clés (extraits exacts du texte). */
function Highlighted({ text, marks }: { text: string; marks: string[] }): ReactNode {
  if (marks.length === 0) return text;
  const re = new RegExp(`(${marks.map(escapeRe).join("|")})`, "g");
  return text.split(re).map((part, i) =>
    marks.includes(part) ? (
      <mark key={i} className="rounded bg-primary/30 px-0.5 text-text">{part}</mark>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

/**
 * Démonstration simulée de l'accueil : aucun compte, aucune donnée envoyée, aucune génération réelle.
 * Les étapes sont des minuteurs locaux ; le libellé le rappelle à l'utilisateur.
 */
export default function LandingDemo() {
  const [topicId, setTopicId] = useState(DEMO_TOPICS[0].id);
  const [stage, setStage] = useState(0);
  const [index, setIndex] = useState(0);

  const topic: DemoTopic = DEMO_TOPICS.find((t) => t.id === topicId) ?? DEMO_TOPICS[0];
  const running = stage >= 1 && stage < DONE;
  const done = stage === DONE;
  const marks = stage >= 2 ? topic.keyPoints : [];
  const total = topic.slides.length;

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => setStage((s) => s + 1), STEP_MS);
    return () => window.clearTimeout(timer);
  }, [stage, running]);

  function pickTopic(id: string) {
    setTopicId(id);
    setStage(0);
    setIndex(0);
  }

  function run() {
    setIndex(0);
    setStage(1);
  }

  return (
    <div>
      <p className="mb-5 inline-flex flex-wrap items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-muted">
        Simulated demo · sample text only · nothing is uploaded or saved
      </p>

      <ol className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Demo progress">
        {STEPS.map((label, i) => {
          const state = stage > i + 1 ? "done" : stage === i + 1 ? "active" : "pending";
          return (
            <li
              key={label}
              aria-current={state === "active" ? "step" : undefined}
              className={cx(
                "flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors",
                state === "pending" ? "border-border text-muted" : "border-primary/40 bg-surface text-text",
              )}
            >
              {state === "done" && <Check className="h-4 w-4 text-accent" aria-hidden />}
              {state === "active" && <Loader2 className="spin-slow h-4 w-4 text-accent" aria-hidden />}
              {state === "pending" && <span className="h-2 w-2 rounded-full bg-border" aria-hidden />}
              {label}
            </li>
          );
        })}
      </ol>

      <div className="grid gap-5 lg:grid-cols-3">
        <section aria-labelledby="demo-source" className="rounded-card-lg border border-border bg-surface p-5 shadow-soft">
          <h3 id="demo-source" className="mb-3 flex items-center gap-2 text-sm font-bold">
            <FileText className="h-4 w-4 text-accent" aria-hidden /> Sample text
          </h3>
          <p className="text-sm leading-relaxed text-muted">
            <Highlighted text={topic.excerpt} marks={marks} />
          </p>
          {stage >= 2 && (
            <p className="mt-4 text-xs font-semibold text-accent">Highlighted key points (simulated analysis)</p>
          )}
        </section>

        <section aria-labelledby="demo-outline" className="rounded-card-lg border border-border bg-surface p-5 shadow-soft">
          <h3 id="demo-outline" className="mb-3 text-sm font-bold">Outline</h3>
          {stage < 3 ? (
            <p className="text-sm text-muted">The outline appears after the analysis step.</p>
          ) : (
            <ol className="space-y-2">
              {topic.slides.map((s, i) => (
                <li
                  key={s.id}
                  className="fade-up flex items-center gap-3 rounded-xl border border-border bg-bg px-3 py-2.5 text-sm"
                  style={{ animationDelay: `${i * 120}ms` }}
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-brand text-xs font-bold text-ink">{i + 1}</span>
                  <span className="truncate">{s.title}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section aria-labelledby="demo-preview" className="rounded-card-lg border border-border bg-surface p-5 shadow-soft">
          <h3 id="demo-preview" className="mb-3 text-sm font-bold">Slides</h3>
          {stage < 4 ? (
            <div className="flex aspect-video items-center justify-center rounded-xl border border-dashed border-border px-4 text-center text-sm text-muted">
              {running ? "Designing the slides…" : "Press “Run the demo” to start."}
            </div>
          ) : (
            <>
              <div className="aspect-video overflow-hidden rounded-xl border border-border">
                <SlideView slide={topic.slides[index]} tpl={SAMPLE_TEMPLATE} deckTitle={topic.title} index={index} total={total} />
              </div>
              <div className="mt-3 flex items-center justify-between">
                <Button variant="outline" size="sm" onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0} aria-label="Previous slide">
                  <ArrowLeft className="h-4 w-4" />
                </Button>
                <Button variant="outline" size="sm" onClick={() => setIndex((i) => Math.min(total - 1, i + 1))} disabled={index === total - 1} aria-label="Next slide">
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </>
          )}
        </section>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Choose a sample text">
          {DEMO_TOPICS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={t.id === topicId}
              onClick={() => pickTopic(t.id)}
              className={cx(
                "rounded-full border px-4 py-1.5 text-sm font-semibold transition",
                t.id === topicId ? "border-transparent bg-brand text-ink" : "border-border bg-surface text-muted hover:text-text",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          {done && (
            <Link href="/signup">
              <Button variant="outline" size="md">Create a deck like this <ArrowRight className="h-4 w-4" /></Button>
            </Link>
          )}
          <Button variant={done ? "outline" : "primary"} size="md" onClick={run} disabled={running}>
            {running ? (
              <><Loader2 className="spin-slow h-4 w-4" aria-hidden /> Running…</>
            ) : done ? (
              <><RotateCcw className="h-4 w-4" aria-hidden /> Replay</>
            ) : (
              <><Play className="h-4 w-4" aria-hidden /> Run the demo</>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
