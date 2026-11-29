"use client";

import type { Tone } from "@/lib/types";
import { glass, toneDot } from "@/lib/theme";

export default function Card({
  id,
  label,
  headline,
  tone = "neutral",
  sample = false,
  open,
  onToggle,
  children,
}: {
  id: string;
  label: string;
  headline: string;
  tone?: Tone;
  sample?: boolean;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={`scroll-mt-24 overflow-hidden rounded-3xl ${glass}`}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-4 p-5 text-left active:bg-white/5"
      >
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">
            <span className={`h-1.5 w-1.5 rounded-full ${toneDot[tone]}`} />
            {label}
            {sample && (
              <span className="rounded-full bg-copper-500/15 px-1.5 py-px text-[9px] tracking-wider text-copper-300 ring-1 ring-copper-400/30">
                SAMPLE
              </span>
            )}
          </span>
          <span className="mt-1.5 block font-display text-lg font-medium leading-snug sm:text-xl text-slate-50">{headline}</span>
        </span>
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/5 ring-1 ring-white/10 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 9l6 6 6-6" /></svg>
        </span>
      </button>
      {open && <div className="px-5 pb-5">{children}</div>}
    </section>
  );
}
