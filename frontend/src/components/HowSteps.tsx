"use client";

import { useEffect, useRef, useState } from "react";
import { Download, PenLine, Upload, Wand2, type LucideIcon } from "lucide-react";
import { cx } from "./ui";

const STEPS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Upload, title: "Add your content", text: "Paste your notes or write a brief about the topic." },
  { icon: Wand2, title: "Configure", text: "Choose length, language, audience, objective and template." },
  { icon: PenLine, title: "Review and refine", text: "Edit titles, bullets and speaker notes, or regenerate one slide." },
  { icon: Download, title: "Present or export", text: "Open the full-screen presenter, or download PPTX or PDF." },
];

const STEP_MS = 2600;

/**
 * Étapes animées : l'étape active avance toutes les 2,6 s tant que la section
 * est visible. Survol ou focus mettent en pause ; cliquer sur un numéro choisit l'étape.
 * Sans animation (préférence « réduire les mouvements ») toutes les étapes restent statiques.
 */
export default function HowSteps() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [motionOk, setMotionOk] = useState(false);
  const rootRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    setMotionOk(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const running = visible && !paused && motionOk;

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setActive((a) => (a + 1) % STEPS.length), STEP_MS);
    return () => window.clearInterval(id);
  }, [running]);

  return (
    <ol
      ref={rootRef}
      className="mt-14 grid gap-8 md:grid-cols-4"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {STEPS.map((s, i) => {
        const on = i === active;
        const done = i < active;
        return (
          <li
            key={s.title}
            aria-current={on ? "step" : undefined}
            className="rv relative"
            style={{ ["--d" as string]: `${i * 120}ms` }}
          >
            {i < STEPS.length - 1 && (
              <span
                aria-hidden
                className="absolute left-[5.5rem] right-[-2rem] top-6 hidden h-px bg-border md:block"
              >
                <span
                  className={cx(
                    "block h-full origin-left bg-brand transition-transform duration-700 ease-out",
                    done ? "scale-x-100" : "scale-x-0",
                  )}
                />
              </span>
            )}

            <div className="relative flex items-center gap-3">
              <button
                type="button"
                onClick={() => setActive(i)}
                aria-label={`Step ${i + 1}: ${s.title}`}
                className={cx(
                  "flex h-12 w-12 items-center justify-center rounded-2xl font-display text-lg font-extrabold transition-all duration-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                  on && "scale-110 bg-brand text-ink shadow-glow",
                  !on && done && "bg-brand text-ink",
                  !on && !done && "border border-border bg-surface-2 text-muted",
                )}
              >
                {i + 1}
              </button>
              <s.icon
                aria-hidden
                className={cx(
                  "h-5 w-5 transition-all duration-500",
                  on ? "scale-110 text-accent" : "text-muted",
                )}
              />
            </div>

            <h3 className={cx("mt-5 text-lg transition-colors duration-500", on ? "text-text" : "text-muted")}>
              {s.title}
            </h3>
            <p className="mt-2 text-sm text-muted">{s.text}</p>
          </li>
        );
      })}
    </ol>
  );
}
