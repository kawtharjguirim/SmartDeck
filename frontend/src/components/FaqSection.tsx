"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { cx } from "./ui";

const FAQ = [
  {
    q: "What formats can I export?",
    a: "Every deck can be exported as an editable PowerPoint (PPTX) file or as a PDF. Speaker notes are included in the PPTX export.",
  },
  {
    q: "Which languages are supported?",
    a: "Decks can be generated in English, French or Arabic.",
  },
  {
    q: "Are my uploaded files analysed automatically?",
    a: "Not yet. The create flow accepts files, but generation currently uses your title, objective, audience, notes and selected template. Automatic extraction from documents is not active in this version.",
  },
  {
    q: "Can I edit the generated slides?",
    a: "Yes. Edit titles, bullets, quotes and speaker notes in the editor, or regenerate a single slide you do not want to keep.",
  },
  {
    q: "Is the video on this page a real recording?",
    a: "Yes. It was recorded from the running app with sample data and no audio. The deck is produced by the same generation service the app uses.",
  },
  {
    q: "Where are my presentations stored?",
    a: "In your SmartDeck account, on the server. They are only visible after you sign in.",
  },
  {
    q: "I forgot my password. What happens next?",
    a: "Password reset by email is not active in this version: the request is recorded, but no email is sent yet.",
  },
  {
    q: "Is there a free plan?",
    a: "Yes. The Free plan is listed in the pricing section above.",
  },
];

/** Accordéon accessible : un seul panneau ouvert à la fois, boutons avec aria-expanded et aria-controls. */
export default function FaqSection() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <div className="mx-auto max-w-3xl divide-y divide-border overflow-hidden rounded-card-lg border border-border bg-surface shadow-soft">
      {FAQ.map((item, i) => {
        const isOpen = open === i;
        const buttonId = `faq-button-${i}`;
        const panelId = `faq-panel-${i}`;
        return (
          <div key={item.q}>
            <h3>
              <button
                id={buttonId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpen(isOpen ? null : i)}
                className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left font-display text-base font-bold transition-colors hover:text-accent"
              >
                {item.q}
                <ChevronDown className={cx("h-5 w-5 shrink-0 text-muted transition-transform duration-300", isOpen && "rotate-180")} aria-hidden />
              </button>
            </h3>
            <div id={panelId} role="region" aria-labelledby={buttonId} hidden={!isOpen}>
              <p className="px-6 pb-5 text-sm leading-relaxed text-muted">{item.a}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
