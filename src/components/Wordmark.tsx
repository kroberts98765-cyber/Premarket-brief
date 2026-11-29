/** The app's logo: a burgundy gradient mark with a rising line, plus "THE Market Brief". */

export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden className="shrink-0 drop-shadow-[0_4px_12px_rgba(110,31,51,0.55)]">
      <defs>
        <linearGradient id="pmb-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c0475f" />
          <stop offset="1" stopColor="#5a1f2b" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#pmb-mark)" />
      {/* Line + dot are centred in the square */}
      <path d="M8 28.5l7-8 5 4 10-11" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="30" cy="13.5" r="2.4" fill="#fff" />
    </svg>
  );
}

/** "THE" sits at the top of "Market", like a small raised label. */
export function WordmarkText({ size = "md" }: { size?: "md" | "lg" }) {
  const lg = size === "lg";
  return (
    <span className="flex min-w-0 items-start gap-1.5">
      <span
        className={`shrink-0 font-display font-semibold uppercase leading-none text-wine-300 ${
          lg ? "mt-1.5 text-xs tracking-[0.35em]" : "mt-[3px] text-[9px] tracking-[0.3em]"
        }`}
      >
        The
      </span>
      <span
        className={`truncate bg-gradient-to-r from-white via-white to-wine-200 bg-clip-text font-display font-bold leading-none tracking-tight text-transparent ${
          lg ? "text-4xl" : "text-xl sm:text-[1.4rem]"
        }`}
      >
        Market Brief
      </span>
    </span>
  );
}

export default function Wordmark({ size = "md" }: { size?: "md" | "lg" }) {
  const lg = size === "lg";
  return (
    <span className="flex min-w-0 items-center gap-3">
      <LogoMark size={lg ? 48 : 34} />
      <WordmarkText size={size} />
    </span>
  );
}
