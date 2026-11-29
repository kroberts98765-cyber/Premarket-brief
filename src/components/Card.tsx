"use client";

import type { Tone } from "@/lib/types";
import { glass, toneDot } from "@/lib/theme";

/**
 * A dashboard tile. Closed: label, headline and a small glanceable preview.
 * Open: spans the full width of the grid and shows all the detail.
 */
export default function Card({
  id,
  label,
  headline,
  tone = "neutral",
  sample = false,
  open,
  wide = false,
  onToggle,
  preview,
  children,
}: {
  id: string;
  label: string;
  headline: string;
  tone?: Tone;
  sample?: boolean;
  open: boolean;
  /** Stretch across both columns (used when the tile next to it is open, so there's no gap). */
  wide?: boolean;
  onToggle: () => void;
  preview?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={`flex scroll-mt-24 flex-col overflow-hidden rounded-3xl ${glass} ${open || wide ? "md:col-span-2" : ""}`}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-start gap-3 p-4 text-left active:bg-white/5 sm:p-5">
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.18em] text-slate-400">
            <span className={`h-1.5 w-1.5 rounded-full ${toneDot[tone]}`} />
            {label}
            {sample && (
              <span className="rounded-full bg-copper-500/15 px-1.5 py-px text-[9px] tracking-wider text-copper-300 ring-1 ring-copper-400/30">SAMPLE</span>
            )}
          </span>
          <span className="mt-1.5 block font-display text-base font-medium leading-snug text-slate-50 sm:text-[1.05rem]">{headline}</span>
        </span>
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/5 text-slate-300 ring-1 ring-white/10 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </span>
      </button>
      {!open && preview && (
        <div className="mt-auto cursor-pointer px-4 pb-4 sm:px-5 sm:pb-5" onClick={onToggle}>
          {preview}
        </div>
      )}
      {open && <div className="px-4 pb-5 sm:px-5">{children}</div>}
    </section>
  );
}
