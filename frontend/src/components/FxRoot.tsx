"use client";

import { useEffect } from "react";

/**
 * Effets visuels globaux (une seule installation pour toute l'application) :
 * inclinaison 3D (.tilt), effet aimant (.magnetic), ondulation (.ripple-host),
 * révélation au scroll (.rv), compteurs animés ([data-count]) et parallaxe ([data-parallax]).
 */
export default function FxRoot() {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const onMove = (e: PointerEvent) => {
      if (reduce) return;
      const target = e.target as HTMLElement | null;
      if (!target || typeof target.closest !== "function") return;

      const tilt = target.closest<HTMLElement>(".tilt");
      if (tilt) {
        const r = tilt.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        tilt.style.setProperty("--ry", `${(px - 0.5) * 12}deg`);
        tilt.style.setProperty("--rx", `${(0.5 - py) * 10}deg`);
      }

      const mag = target.closest<HTMLElement>(".magnetic");
      if (mag) {
        const r = mag.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        mag.style.translate = `${dx * 0.18}px ${dy * 0.25}px`;
      }
    };

    const onOut = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || typeof target.closest !== "function") return;
      const related = e.relatedTarget as Node | null;

      const tilt = target.closest<HTMLElement>(".tilt");
      if (tilt && (!related || !tilt.contains(related))) {
        tilt.style.removeProperty("--rx");
        tilt.style.removeProperty("--ry");
      }
      const mag = target.closest<HTMLElement>(".magnetic");
      if (mag && (!related || !mag.contains(related))) mag.style.translate = "";
    };

    const onDown = (e: PointerEvent) => {
      if (reduce) return;
      const target = e.target as HTMLElement | null;
      const host = target?.closest<HTMLElement>(".ripple-host");
      if (!host) return;
      const r = host.getBoundingClientRect();
      const span = document.createElement("span");
      span.className = "ripple";
      span.style.left = `${e.clientX - r.left - 10}px`;
      span.style.top = `${e.clientY - r.top - 10}px`;
      host.appendChild(span);
      setTimeout(() => span.remove(), 650);
    };

    const animateNumber = (el: HTMLElement) => {
      const raw = el.dataset.count ?? "0";
      const target = parseFloat(raw);
      const suffix = el.dataset.suffix ?? "";
      const decimals = raw.includes(".") ? 1 : 0;
      if (reduce) {
        el.textContent = target.toFixed(decimals) + suffix;
        return;
      }
      const start = performance.now();
      const frame = (now: number) => {
        const p = Math.min(1, (now - start) / 1200);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = (target * eased).toFixed(decimals) + suffix;
        if (p < 1) requestAnimationFrame(frame);
      };
      el.textContent = "0" + suffix;
      requestAnimationFrame(frame);
    };

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          el.classList.add("in");
          if (el.dataset.count) animateNumber(el);
          io.unobserve(el);
        }
      },
      { threshold: 0.15 },
    );

    // Suivi local à chaque exécution de l'effet : en mode strict (npm run dev), React relance
    // l'effet après un nettoyage ; un marqueur stocké dans le DOM empêcherait alors l'observation.
    const seen = new WeakSet<Element>();
    const observe = () => {
      document.querySelectorAll<HTMLElement>(".rv, [data-count]").forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        // Élément déjà passé au-dessus de l'écran (arrivée par une ancre) : on le révèle directement.
        if (reduce || el.getBoundingClientRect().bottom < 0) {
          el.classList.add("in");
          if (el.dataset.count) animateNumber(el);
          return;
        }
        io.observe(el);
      });
    };

    const onScroll = () => {
      if (reduce) return;
      document.querySelectorAll<HTMLElement>("[data-parallax]").forEach((el) => {
        const speed = parseFloat(el.dataset.parallax ?? "0");
        el.style.translate = `0 ${window.scrollY * speed}px`;
      });
    };

    observe();
    const mo = new MutationObserver(observe);
    mo.observe(document.body, { childList: true, subtree: true });
    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerout", onOut, { passive: true });
    document.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      mo.disconnect();
      io.disconnect();
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerout", onOut);
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return null;
}
