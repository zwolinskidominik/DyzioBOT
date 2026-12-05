/**
 * Własna ikona dymka czatu (pełny dymek z „ogonkiem” w lewym dolnym rogu i trzema kropkami).
 * Rysowana od zera, bez zewnętrznych licencji. Kolor dymka = currentColor, kropki = `dotColor`.
 */
export function ChatBubbleIcon({ className, dotColor }: { className?: string; dotColor: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 2.5c5.25 0 9.5 3.98 9.5 8.9s-4.25 8.9-9.5 8.9c-1.32 0-2.58-.25-3.72-.7L3.9 21.3a.6.6 0 0 1-.8-.73l1.13-3.73A8.55 8.55 0 0 1 2.5 11.4c0-4.92 4.25-8.9 9.5-8.9Z"
      />
      <circle cx="8" cy="11.4" r="1.35" fill={dotColor} />
      <circle cx="12" cy="11.4" r="1.35" fill={dotColor} />
      <circle cx="16" cy="11.4" r="1.35" fill={dotColor} />
    </svg>
  );
}
