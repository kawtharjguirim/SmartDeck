export default function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display text-lg font-extrabold tracking-tight ${className}`}>
      <span className="relative flex h-8 w-8 items-center justify-center rounded-xl bg-brand shadow-soft">
        <svg viewBox="0 0 24 24" className="h-4 w-4 text-ink" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect x="3" y="5" width="18" height="12" rx="2.5" />
          <path d="M8 21h8M12 17v4" />
        </svg>
      </span>
      SmartDeck <span className="grad-text">AI</span>
    </span>
  );
}
