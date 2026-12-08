"use client";

import Link from "next/link";
import { useRef } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import SlideView from "@/components/SlideView";
import type { Template } from "@/lib/types";

interface Props {
  templates: Template[];
  selected: string;
  onPick: (id: string) => void;
}

export default function PopularTemplates({ templates, selected, onPick }: Props) {
  const trackRef = useRef<HTMLDivElement>(null);

  const scrollBy = (dir: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.round(el.clientWidth * 0.8), behavior: "smooth" });
  };

  return (
    <section className="fade-up space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-2xl">Popular templates</h2>
        <Link href="/templates" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
          Browse all templates <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="relative">
        <button
          type="button"
          onClick={() => scrollBy(-1)}
          aria-label="Previous templates"
          className="lift absolute -left-3 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-surface shadow-soft md:flex"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => scrollBy(1)}
          aria-label="Next templates"
          className="lift absolute -right-3 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-surface shadow-soft md:flex"
        >
          <ChevronRight className="h-5 w-5" />
        </button>

        <div
          ref={trackRef}
          className="flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {templates.map((t) => {
            const active = selected === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onPick(t.id)}
                aria-pressed={active}
                className={`lift group w-[min(78%,260px)] shrink-0 snap-start overflow-hidden rounded-2xl border-2 bg-surface text-left shadow-soft transition sm:w-[calc(50%-0.5rem)] lg:w-[calc(25%-0.75rem)] ${
                  active ? "border-primary" : "border-transparent hover:border-border"
                }`}
              >
                <div className="aspect-video overflow-hidden">
                  <div className="h-full w-full transition duration-500 group-hover:scale-[1.04]">
                    <SlideView slide={{ id: `pop-${t.id}`, type: "title", title: t.name }} tpl={t} />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                  <p className="truncate text-sm font-semibold">{t.name}</p>
                  <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted">{t.cat}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
