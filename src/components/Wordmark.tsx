/** The app's logo: a gradient mark with a rising line, plus "THE Market Brief". */

export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden className="shrink-0 drop-shadow-[0_4px_12px_rgba(154,48,69,0.45)]">
      <defs>
        <linearGradient id="pmb-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e39566" />
          <stop offset="1" stopColor="#9a3045" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#pmb-mark)" />
      <path d="M9 27l7-8 5 4 10-11" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="31" cy="12" r="2.4" fill="#fff" />
    </svg>
  );
}

export default function Wordmark({ size = "md" }: { size?: "md" | "lg" }) {
  const lg = size === "lg";
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <LogoMark size={lg ? 48 : 34} />
      <span className="flex min-w-0 items-baseline gap-1.5">
        <span className={`shrink-0 font-display font-semibold uppercase text-copper-300 ${lg ? "text-xs tracking-[0.35em]" : "text-[9px] tracking-[0.3em]"}`}>
          The
        </span>
        <span
          className={`truncate bg-gradient-to-r from-white via-white to-copper-200 bg-clip-text font-display font-bold tracking-tight text-transparent ${
            lg ? "text-4xl" : "text-xl sm:text-[1.4rem]"
          }`}
        >
          Market Brief
        </span>
      </span>
    </span>
  );
}
