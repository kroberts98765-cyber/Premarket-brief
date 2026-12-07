/** The app's logo: an accent-coloured gradient mark with a rising line, plus the app name from src/config/app.ts. */
import { useId } from "react";
import { APP } from "@/config/app";

export function LogoMark({ size = 36 }: { size?: number }) {
  // Unique gradient id per logo: a shared id breaks when one copy is hidden (e.g. the side panel on small screens).
  const gid = `pmb-mark-${useId().replace(/:/g, "")}`;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden className="shrink-0 drop-shadow-[0_4px_14px_rgb(var(--accent-500)/0.7)]">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: "rgb(var(--accent-500))" }} />
          <stop offset="1" style={{ stopColor: "rgb(var(--accent-900))" }} />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill={`url(#${gid})`} />
      {/* Line + dot are centred in the square */}
      <path d="M8 28.5l7-8 5 4 10-11" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="30" cy="13.5" r="2.4" fill="#fff" />
    </svg>
  );
}

/** "THE" sits at the top of "Market", like a small raised label. */
export function WordmarkText({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const lg = size === "lg";
  return (
    <span className="flex min-w-0 items-start gap-1.5">
      {APP.kicker && (
        <span
          className={`shrink-0 font-display font-bold uppercase leading-none text-accent-400 ${
            lg ? "mt-1.5 text-xs tracking-[0.35em]" : "mt-[3px] text-[9px] tracking-[0.3em]"
          }`}
        >
          {APP.kicker}
        </span>
      )}
      <span
        className={`truncate bg-gradient-to-r from-white via-white to-accent-200 bg-clip-text font-display font-bold leading-none tracking-tight text-transparent ${
          lg ? "text-4xl" : size === "sm" ? "text-lg" : "text-xl sm:text-[1.4rem]"
        }`}
      >
        {APP.name}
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
