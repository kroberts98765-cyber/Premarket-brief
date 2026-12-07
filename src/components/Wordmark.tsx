/** The app's logo: an accent-coloured gradient mark with a rising line, plus the app name from src/config/app.ts. */
import { useId } from "react";
import { APP } from "@/config/app";

/** Clear-glass tile (logo option "Glass rise B"): frosted glass with the theme colour glowing from the bottom corner. */
export function LogoMark({ size = 36 }: { size?: number }) {
  // Unique gradient ids per logo: shared ids break when one copy is hidden (e.g. the side panel on small screens).
  const id = `pmb-${useId().replace(/:/g, "")}`;
  const acc = (step: string, a: number) => ({ stopColor: `rgb(var(--accent-${step}))`, stopOpacity: a });
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden className="shrink-0 drop-shadow-[0_6px_16px_rgb(0_0_0/0.55)]">
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".16" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".05" />
          <stop offset="1" stopColor="#fff" stopOpacity=".09" />
        </linearGradient>
        <radialGradient id={`${id}c`} cx=".85" cy=".9" r=".75">
          <stop offset="0" style={acc("400", 0.65)} />
          <stop offset=".55" style={acc("500", 0.3)} />
          <stop offset="1" style={acc("500", 0)} />
        </radialGradient>
        <radialGradient id={`${id}t`} cx=".15" cy=".05" r=".5">
          <stop offset="0" style={acc("300", 0.23)} />
          <stop offset="1" style={acc("300", 0)} />
        </radialGradient>
        <linearGradient id={`${id}h`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".38" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}e`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".85" />
          <stop offset=".35" stopColor="#fff" stopOpacity=".18" />
          <stop offset=".7" stopColor="#fff" stopOpacity=".08" />
          <stop offset="1" stopColor="#fff" stopOpacity=".5" />
        </linearGradient>
        <linearGradient id={`${id}l`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity=".8" />
          <stop offset="1" stopColor="#fff" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="#14151a" fillOpacity=".55" />
      <rect width="40" height="40" rx="11" fill={`url(#${id}c)`} />
      <rect width="40" height="40" rx="11" fill={`url(#${id}t)`} />
      <rect width="40" height="40" rx="11" fill={`url(#${id}b)`} />
      <path d="M11 .6h18A10.4 10.4 0 0 1 39.4 11v3.2C28 18 12 18 .6 12.6V11A10.4 10.4 0 0 1 11 .6z" fill={`url(#${id}h)`} />
      <rect x=".5" y=".5" width="39" height="39" rx="10.5" fill="none" stroke={`url(#${id}e)`} strokeWidth="1" />
      <path d="M9 27l7-8 5 4 10-11" fill="none" stroke={`url(#${id}l)`} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="31" cy="12" r="2.4" fill="#fff" />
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
