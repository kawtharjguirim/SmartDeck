"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { Slide, Template } from "@/lib/types";
import SlideView from "./SlideView";

interface Props {
  slides: Slide[];
  tpl: Template;
  title: string;
  startIndex: number;
  onExit: (index: number) => void;
}

/** Mode présentation plein écran : flèches, espace, Échap. */
export default function PresentMode({ slides, tpl, title, startIndex, onExit }: Props) {
  const [index, setIndex] = useState(startIndex);
  const last = slides.length - 1;

  const next = useCallback(() => setIndex((i) => Math.min(i + 1, last)), [last]);
  const prev = useCallback(() => setIndex((i) => Math.max(i - 1, 0)), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (["ArrowRight", " ", "PageDown"].includes(e.key)) { e.preventDefault(); next(); }
      if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); prev(); }
      if (e.key === "Escape") onExit(index);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, onExit, index]);

  const slide = slides[index];
  return (
    <div className="fixed inset-0 z-[95] flex flex-col bg-black text-white" style={{ margin: 0 }} role="dialog" aria-label="Presentation mode">
      <div className="flex flex-1 items-center justify-center p-4 md:p-10">
        <div className="fade-up aspect-video w-full max-w-6xl overflow-hidden rounded-2xl shadow-lift" onClick={next}>
          {slide && <SlideView slide={slide} tpl={tpl} deckTitle={title} index={index} total={slides.length} />}
        </div>
      </div>
      <div className="flex items-center justify-between gap-4 px-6 pb-5 text-sm text-white/70">
        <div className="flex items-center gap-2">
          <button onClick={prev} disabled={index === 0} aria-label="Previous slide" className="rounded-lg p-2 hover:bg-white/10 disabled:opacity-30"><ChevronLeft className="h-5 w-5" /></button>
          <span className="w-16 text-center">{index + 1} / {slides.length}</span>
          <button onClick={next} disabled={index === last} aria-label="Next slide" className="rounded-lg p-2 hover:bg-white/10 disabled:opacity-30"><ChevronRight className="h-5 w-5" /></button>
        </div>
        <span className="hidden sm:block">← → to navigate · Esc to exit</span>
        <button onClick={() => onExit(index)} className="flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 hover:bg-white/20">
          <X className="h-4 w-4" /> Exit
        </button>
      </div>
    </div>
  );
}
