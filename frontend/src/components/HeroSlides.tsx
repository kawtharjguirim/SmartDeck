"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { HERO_SLIDES, SAMPLE_TEMPLATE } from "@/lib/samples";
import SlideView from "./SlideView";
import { cx } from "./ui";

const N = HERO_SLIDES.length;
const INTERVAL_MS = 4200;

/** Décalage de la diapositive i par rapport à la diapositive active, dans le sens le plus court (-N/2 … N/2). */
function offsetOf(i: number, active: number): number {
  let d = i - active;
  if (d > N / 2) d -= N;
  if (d < -N / 2) d += N;
  return d;
}

/**
 * Carrousel 3D de diapositives : défilement automatique (en pause au survol, au focus, hors écran),
 * boutons, points et flèches clavier. Animation réduite si l'utilisateur le demande.
 */
export default function HeroSlides() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(true);
  const [reduce, setReduce] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setReduce(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (paused || !inView || reduce) return;
    const timer = window.setInterval(() => setActive((a) => (a + 1) % N), INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [paused, inView, reduce]);

  const go = (n: number) => setActive(((n % N) + N) % N);

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      go(active + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      go(active - 1);
    }
  }

  return (
    <div
      ref={rootRef}
      className="tilt"
      role="region"
      aria-roledescription="carousel"
      aria-label="Sample slides"
      tabIndex={0}
      onKeyDown={onKey}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="relative aspect-[16/10] w-full" style={{ perspective: "1400px" }} aria-hidden="true">
        {HERO_SLIDES.map((s, i) => {
          const d = offsetOf(i, active);
          const ad = Math.abs(d);
          return (
            <div
              key={s.id}
              className="absolute left-1/2 top-1/2 w-[64%] overflow-hidden rounded-card border border-border bg-surface shadow-lift"
              style={{
                transform: `translate(-50%, -50%) translateX(${d * 52}%) translateZ(${-ad * 180}px) rotateY(${-d * 34}deg) scale(${1 - ad * 0.08})`,
                opacity: ad >= 2 ? 0 : 1 - ad * 0.35,
                zIndex: 10 - ad,
                transition: "transform 700ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 700ms ease",
                pointerEvents: d === 0 ? "auto" : "none",
              }}
            >
              <div className="aspect-video">
                <SlideView slide={s} tpl={SAMPLE_TEMPLATE} deckTitle="Q3 Growth Strategy" index={i} total={N} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 flex items-center justify-between">
        <button
          type="button"
          onClick={() => go(active - 1)}
          aria-label="Previous slide"
          className="rounded-xl border border-border bg-surface p-2 text-muted hover:text-text"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="flex items-center gap-2">
          {HERO_SLIDES.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => go(i)}
              aria-label={`Show slide ${i + 1}`}
              aria-current={i === active ? "true" : undefined}
              className={cx("h-2 rounded-full transition-all duration-300", i === active ? "w-6 bg-brand" : "w-2 bg-border hover:bg-muted")}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => go(active + 1)}
          aria-label="Next slide"
          className="rounded-xl border border-border bg-surface p-2 text-muted hover:text-text"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
