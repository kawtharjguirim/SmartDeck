"use client";

import { useRef, useState, type FormEvent } from "react";
import { MessageCircle, PenLine, Send, Wand2, X } from "lucide-react";
import { api } from "@/lib/api";
import type { Deck, Slide } from "@/lib/types";
import { Button, cx } from "@/components/ui";
import AssistantAvatar from "./AssistantAvatar";

type Msg = { role: "user" | "assistant"; content: string };

/** Retire le Markdown éventuel renvoyé par le modèle : gras, titres et puces. */
function plain(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s*[-*•]\s+/gm, "• ")
    .trim();
}

const GREETING: Msg = {
  role: "assistant",
  content:
    "Hi! I'm your presentation coach. To prepare your talk, tell me who the audience is and what you want them to do afterwards.",
};

interface Props {
  deck: Deck;
  slide: Slide | undefined;
  onApply: (slide: Slide) => void;
}

export default function AssistantPanel({ deck, slide, onApply }: Props) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([GREETING]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState<"chat" | "rewrite" | null>(null);
  const [preview, setPreview] = useState<Slide | null>(null);
  const [error, setError] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  const scrollDown = () => setTimeout(() => listRef.current?.scrollTo({ top: 1e6, behavior: "smooth" }), 50);

  const outline = {
    title: deck.title,
    lang: deck.lang,
    slides: deck.slides.map((s) => ({ type: s.type, title: s.title, bullets: s.bullets ?? [], notes: s.notes ?? "" })),
  };

  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    const next = [...messages, { role: "user" as const, content: text }];
    setMessages(next);
    setInput("");
    setError("");
    setBusy("chat");
    scrollDown();
    try {
      const res = await api<{ reply: string }>("/assistant/chat", {
        method: "POST",
        json: { ...outline, messages: next.slice(-12) },
      });
      setMessages((m) => [...m, { role: "assistant", content: res.reply }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The assistant is unavailable");
    } finally {
      setBusy(null);
      scrollDown();
    }
  };

  const rewrite = async () => {
    const instruction = input.trim();
    if (!slide || !instruction || busy) return;
    setError("");
    setPreview(null);
    setBusy("rewrite");
    try {
      const res = await api<{ slide: Slide }>("/assistant/rewrite", {
        method: "POST",
        json: { lang: deck.lang, slide, instruction },
      });
      setPreview(res.slide);
      setInput("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Rewrite failed");
    } finally {
      setBusy(null);
    }
  };

  const apply = () => {
    if (!preview) return;
    onApply(preview);
    setMessages((m) => [...m, { role: "assistant", content: `Applied to slide: "${preview.title}".` }]);
    setPreview(null);
    scrollDown();
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open the presentation coach"
          className="lift fixed bottom-6 right-6 z-40 flex h-16 w-16 items-center justify-center rounded-full bg-surface shadow-lift ring-2 ring-primary/30"
        >
          <AssistantAvatar className="h-14 w-14" />
        </button>
      )}

      {open && (
        <section
          aria-label="Presentation coach"
          className="fade-up fixed bottom-6 right-6 z-40 flex max-h-[min(640px,80vh)] w-[min(380px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-lift"
        >
          <header className="flex items-center gap-3 border-b border-border px-4 py-3">
            <AssistantAvatar state={busy ? "thinking" : "idle"} className="h-10 w-10 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">Presentation coach</p>
              <p className="flex items-center gap-1.5 text-xs text-muted">
                <MessageCircle className="h-3 w-3" /> Local model · asks, then suggests
              </p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close the coach" className="rounded-lg p-1.5 text-muted hover:bg-surface-2">
              <X className="h-4 w-4" />
            </button>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {messages.map((m, i) => (
              <div key={i} className={cx("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                <p
                  className={cx(
                    "max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
                    m.role === "user" ? "rounded-br-md bg-primary text-white" : "rounded-bl-md bg-surface-2 text-text",
                  )}
                >
                  {plain(m.content)}
                </p>
              </div>
            ))}
            {busy === "chat" && (
              <p className="flex items-center gap-2 text-xs text-muted">
                <AssistantAvatar state="thinking" className="h-5 w-5" /> Thinking… the first answer can take a minute.
              </p>
            )}
            {preview && (
              <div className="fade-up rounded-2xl border border-primary/40 bg-primary/5 p-3">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">Proposed slide · {preview.type}</p>
                <p className="mt-1 text-sm font-semibold">{preview.title}</p>
                {(preview.subtitle || preview.quote) && (
                  <p className="mt-0.5 text-xs italic text-muted">{preview.subtitle || preview.quote}</p>
                )}
                {preview.bullets && preview.bullets.length > 0 && (
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-muted">
                    {preview.bullets.map((b, i) => <li key={i}>{b}</li>)}
                  </ul>
                )}
                <div className="mt-3 flex gap-2">
                  <Button size="sm" onClick={apply}>Apply to slide</Button>
                  <Button size="sm" variant="ghost" onClick={() => setPreview(null)}>Discard</Button>
                </div>
              </div>
            )}
            {error && <p role="alert" className="rounded-xl bg-danger/10 px-3 py-2 text-xs text-danger">{error}</p>}
          </div>

          <form onSubmit={send} className="space-y-2 border-t border-border p-3">
            <button
              type="button"
              onClick={rewrite}
              disabled={!slide || !input.trim() || busy !== null}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-primary/50 bg-primary/5 px-3 py-2 text-xs font-semibold text-accent hover:bg-primary/10 disabled:opacity-50"
            >
              {busy === "rewrite" ? <Wand2 className="h-3.5 w-3.5 animate-pulse" /> : <PenLine className="h-3.5 w-3.5" />}
              {busy === "rewrite" ? "Rewriting this slide…" : "Rewrite this slide with the text above"}
            </button>
            <div className="flex items-end gap-2">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                rows={2}
                maxLength={1500}
                placeholder="Answer the coach, or ask a question…"
                aria-label="Message to the coach"
                className="min-h-[44px] flex-1 resize-none rounded-xl border border-border bg-bg px-3 py-2 text-sm focus:border-primary focus:outline-none"
              />
              <button
                type="submit"
                disabled={!input.trim() || busy !== null}
                aria-label="Send"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand text-ink disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <p className="text-[11px] leading-snug text-muted">
              Enter sends a message to the coach. The button above rewrites the current slide.
            </p>
          </form>
        </section>
      )}
    </>
  );
}
