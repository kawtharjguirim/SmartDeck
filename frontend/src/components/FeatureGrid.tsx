"use client";

import { ChevronLeft, ChevronRight, FileText, Globe2, Layers, LucideIcon, PenLine, Presentation, RefreshCw, Sparkles } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { Button, cx } from "./ui";

/* ---------- Carte : halo qui suit le pointeur, reflet, bordure animée, icône qui s'anime ---------- */

function FeatureCard({
  icon: Icon,
  title,
  text,
  wide = false,
  delay,
  children,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  wide?: boolean;
  delay: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);

  function onMove(e: { clientX: number; clientY: number }) {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  }

  return (
    <article
      ref={ref}
      onPointerMove={onMove}
      className={cx("feat rv tilt flex flex-col rounded-card-lg border border-border bg-surface p-6 shadow-soft", wide && "md:col-span-2")}
      style={{ ["--d" as string]: delay }}
    >
      <span className="sheen" aria-hidden="true" />
      <div className="relative z-[1] flex flex-1 flex-col">
        <span className="feat-icon mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-brand text-ink shadow-soft">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <h3 className="text-lg">{title}</h3>
        <p className="mt-2 text-sm text-muted">{text}</p>
        <div className="mt-5 flex-1">{children}</div>
      </div>
    </article>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cx(
        "rounded-full border px-3 py-1 text-xs font-semibold transition",
        active ? "border-transparent bg-brand text-ink" : "border-border bg-surface text-muted hover:text-text",
      )}
    >
      {children}
    </button>
  );
}

/* ---------- Mini-démos ---------- */

const LENGTHS = [5, 10, 20];

/** Structured generation : choisir la longueur fait pousser le plan. */
function LengthDemo() {
  const [n, setN] = useState(10);
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Number of slides">
        {LENGTHS.map((v) => (
          <Chip key={v} active={v === n} onClick={() => setN(v)}>
            {v} slides
          </Chip>
        ))}
      </div>
      <div key={n} className="flex h-20 items-end gap-1.5" aria-hidden="true">
        {Array.from({ length: n }).map((_, i) => (
          <span
            key={i}
            className={cx("fade-up w-full rounded-md", i === 0 ? "bg-brand" : i === n - 1 ? "bg-ink" : "bg-surface-2")}
            style={{ height: `${45 + ((i * 37) % 50)}%`, animationDelay: `${i * 30}ms` }}
          />
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">Agenda, body slides, closing</p>
    </div>
  );
}

const TEMPLATES = [
  { name: "Sunset", from: "#E88A4E", to: "#DC8DB5", ink: "#2B1F2E" },
  { name: "Ocean", from: "#2D8CC4", to: "#7BD3EA", ink: "#0F2A3A" },
  { name: "Minimal", from: "#FAFAFA", to: "#E9E6E3", ink: "#28232D" },
  { name: "Aurora", from: "#5B4BD6", to: "#E58AC7", ink: "#FFFFFF" },
];

/** Templates : chaque modèle recolore l'aperçu. */
function TemplatesDemo() {
  const [k, setK] = useState(0);
  const t = TEMPLATES[k];
  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Template">
        {TEMPLATES.map((x, j) => (
          <Chip key={x.name} active={j === k} onClick={() => setK(j)}>
            {x.name}
          </Chip>
        ))}
      </div>
      <div
        className="mt-4 flex aspect-video flex-col justify-center rounded-xl border border-border p-5 transition-all duration-500"
        style={{ background: `linear-gradient(135deg, ${t.from}, ${t.to})` }}
      >
        <p className="text-[10px] font-bold uppercase tracking-widest transition-colors duration-500" style={{ color: t.ink }}>
          Q3 review
        </p>
        <p className="mt-2 font-display text-xl font-extrabold transition-colors duration-500" style={{ color: t.ink }}>
          Revenue up 18%
        </p>
      </div>
    </div>
  );
}

const LANGS = [
  { code: "EN", lang: "en", dir: "ltr" as const, title: "Growth strategy" },
  { code: "FR", lang: "fr", dir: "ltr" as const, title: "Stratégie de croissance" },
  { code: "AR", lang: "ar", dir: "rtl" as const, title: "استراتيجية النمو" },
];

/** Langues : le même titre, généré dans trois langues (AR en sens droite-gauche). */
function LanguageDemo() {
  const [k, setK] = useState(0);
  const l = LANGS[k];
  return (
    <div>
      <div className="flex gap-2" role="group" aria-label="Language">
        {LANGS.map((x, j) => (
          <Chip key={x.code} active={j === k} onClick={() => setK(j)}>
            {x.code}
          </Chip>
        ))}
      </div>
      <div className="mt-4 flex aspect-video flex-col justify-center rounded-xl border border-border bg-bg p-5">
        <p key={l.code} lang={l.lang} dir={l.dir} className="fade-up font-display text-xl font-extrabold">
          {l.title}
        </p>
        <span className="mt-3 block h-0.5 w-10 bg-brand" aria-hidden="true" />
      </div>
    </div>
  );
}

const SUGGESTIONS = ["Growth strategy", "Where we grow next", "Three priorities for Q4"];

/** Édition : le titre se modifie en direct, et « Regenerate » propose une autre formulation. */
function EditDemo() {
  const [idx, setIdx] = useState(0);
  const [title, setTitle] = useState(SUGGESTIONS[0]);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-3">
        <label className="block text-xs font-semibold text-muted">
          Slide title
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={60}
            className="mt-1 h-10 w-full rounded-xl border border-border bg-bg px-3 text-sm text-text outline-none focus:border-primary"
          />
        </label>
        <Button variant="outline" size="sm" onClick={() => {
          const n = (idx + 1) % SUGGESTIONS.length;
          setIdx(n);
          setTitle(SUGGESTIONS[n]);
        }}>
          <RefreshCw className="h-4 w-4" aria-hidden /> Regenerate
        </Button>
      </div>
      <div className="flex aspect-video flex-col justify-center rounded-xl bg-brand p-4">
        <p className="break-words font-display text-lg font-extrabold text-ink">{title || "Untitled"}</p>
        <span className="mt-2 block h-0.5 w-10 bg-ink/60" aria-hidden="true" />
      </div>
    </div>
  );
}

/** Notes : un interrupteur fait apparaître les notes du présentateur. */
function NotesDemo() {
  const [on, setOn] = useState(false);
  return (
    <div>
      <button type="button" role="switch" aria-checked={on} onClick={() => setOn((v) => !v)} className="flex items-center gap-3 text-sm font-semibold">
        <span className={cx("relative block h-6 w-11 shrink-0 rounded-full transition-colors duration-300", on ? "bg-brand" : "bg-border")}>
          <span className={cx("absolute left-0.5 top-0.5 block h-5 w-5 rounded-full bg-surface shadow-soft transition-transform duration-300", on ? "translate-x-5" : "translate-x-0")} />
        </span>
        Speaker notes
      </button>
      <div className={cx("grid transition-all duration-500", on ? "mt-4 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
        <p className="overflow-hidden rounded-xl bg-bg p-3 text-sm text-muted">Open with the revenue figure, then pause for questions.</p>
      </div>
    </div>
  );
}

const DECK = ["Agenda", "Results", "Next steps"];

/** Présentation : diapositives qui pivotent en 3D, avec précédent et suivant. */
function PresentDemo() {
  const [k, setK] = useState(0);
  return (
    <div>
      <div className="relative aspect-video w-full [perspective:900px]">
        {DECK.map((t, i) => {
          const d = i - k;
          return (
            <div
              key={t}
              aria-hidden={d !== 0}
              className="absolute inset-0 flex items-center justify-center rounded-xl border border-border bg-brand p-4 transition-all duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
              style={{
                transform: `translateX(${d * 12}%) rotateY(${d * -30}deg) scale(${d === 0 ? 1 : 0.9})`,
                opacity: d === 0 ? 1 : 0.25,
                zIndex: d === 0 ? 2 : 1,
              }}
            >
              <p className="font-display text-xl font-extrabold text-ink">{t}</p>
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setK((v) => Math.max(0, v - 1))}
          disabled={k === 0}
          aria-label="Previous slide"
          className="rounded-xl border border-border bg-surface p-2 text-muted hover:text-text disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="flex gap-2" aria-hidden="true">
          {DECK.map((t, i) => (
            <span key={t} className={cx("h-2 rounded-full transition-all duration-300", i === k ? "w-6 bg-brand" : "w-2 bg-border")} />
          ))}
        </div>
        <button
          type="button"
          onClick={() => setK((v) => Math.min(DECK.length - 1, v + 1))}
          disabled={k === DECK.length - 1}
          aria-label="Next slide"
          className="rounded-xl border border-border bg-surface p-2 text-muted hover:text-text disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

/* ---------- Grille ---------- */

export default function FeatureGrid() {
  return (
    <div className="grid gap-6 md:grid-cols-3">
      <FeatureCard icon={Sparkles} title="Structured generation" text="Choose a length and get an agenda, body slides and a closing." wide delay="0ms">
        <LengthDemo />
      </FeatureCard>
      <FeatureCard icon={Layers} title="Eight templates" text="Pick a look. Every slide follows it." delay="100ms">
        <TemplatesDemo />
      </FeatureCard>
      <FeatureCard icon={Globe2} title="Three languages" text="Generate in English, French or Arabic." delay="0ms">
        <LanguageDemo />
      </FeatureCard>
      <FeatureCard icon={PenLine} title="Edit every slide" text="Change a title, or regenerate it." wide delay="100ms">
        <EditDemo />
      </FeatureCard>
      <FeatureCard icon={FileText} title="Speaker notes" text="Add notes to each slide. They are included in PPTX." delay="0ms">
        <NotesDemo />
      </FeatureCard>
      <FeatureCard icon={Presentation} title="Present and export" text="Present full-screen, then export PPTX or PDF." wide delay="100ms">
        <PresentDemo />
      </FeatureCard>
    </div>
  );
}
