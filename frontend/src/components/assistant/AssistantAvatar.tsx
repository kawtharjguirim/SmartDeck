"use client";

import { cx } from "@/components/ui";

export type AvatarState = "idle" | "thinking";

/** Avatar du coach : visage en SVG. Il cligne des yeux au repos et réfléchit (points animés) pendant une réponse. */
export default function AssistantAvatar({ state = "idle", className }: { state?: AvatarState; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cx("assistant-avatar", state === "thinking" && "is-thinking", className)} aria-hidden>
      <defs>
        <linearGradient id="av-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="rgb(var(--primary))" />
          <stop offset="1" stopColor="rgb(var(--rose))" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill="url(#av-bg)" />
      <ellipse cx="32" cy="58" rx="20" ry="10" fill="rgb(var(--surface))" opacity="0.9" />
      <rect x="24" y="36" width="16" height="10" rx="5" fill="rgb(var(--peach))" />
      <circle cx="32" cy="30" r="15" fill="rgb(var(--peach))" />
      <path d="M17 27 q15 -16 30 0 q-2 -7 -15 -8 q-13 1 -15 8z" fill="rgb(var(--ink))" opacity="0.85" />
      <g className="av-eyes">
        <ellipse cx="26" cy="30" rx="2.2" ry="2.8" fill="rgb(var(--ink))" />
        <ellipse cx="38" cy="30" rx="2.2" ry="2.8" fill="rgb(var(--ink))" />
      </g>
      <path d="M27 37 q5 4 10 0" stroke="rgb(var(--ink))" strokeWidth="2" strokeLinecap="round" fill="none" />
      <circle cx="22" cy="36" r="2.4" fill="rgb(var(--rose))" opacity="0.7" />
      <circle cx="42" cy="36" r="2.4" fill="rgb(var(--rose))" opacity="0.7" />
      <g className="av-dots" fill="rgb(var(--surface))">
        <circle cx="26" cy="50" r="2" />
        <circle cx="32" cy="50" r="2" />
        <circle cx="38" cy="50" r="2" />
      </g>
    </svg>
  );
}
