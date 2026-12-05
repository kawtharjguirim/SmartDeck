"use client";

import { useEffect, useRef } from "react";

/**
 * Capsule vidéo : enregistrement réel de l'application (données d'exemple, sans son).
 * Lecture muette lancée quand la vidéo est visible ; désactivée si l'utilisateur préfère moins d'animation.
 */
export default function DemoVideo() {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) v.play().catch(() => undefined);
        else v.pause();
      },
      { threshold: 0.6 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, []);

  return (
    <div className="overflow-hidden rounded-card-lg border border-border bg-surface shadow-lift">
      <video
        ref={ref}
        className="block aspect-video w-full bg-bg"
        src="/demo/smartdeck-tour.mp4"
        poster="/demo/poster.jpg"
        muted
        playsInline
        controls
        preload="metadata"
        aria-label="SmartDeck AI product tour: from the dashboard to a presented deck, 30 seconds, recorded from the running app"
      >
        Your browser cannot play this video.
      </video>
    </div>
  );
}
