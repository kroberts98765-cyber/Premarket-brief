"use client";

import { useState } from "react";
import type { Tone } from "@/lib/types";

const toneDot: Record<Tone, string> = {
  positive: "bg-emerald-400",
  negative: "bg-rose-400",
  neutral: "bg-slate-400",
  mixed: "bg-amber-400",
};

export default function Card({
  step,
  title,
  headline,
  tone = "neutral",
  defaultOpen = false,
  children,
}: {
  step: number;
  title: string;
  headline: string;
  tone?: Tone;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/70">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-start gap-3 p-4 text-left active:bg-slate-800/50"
      >
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-800 text-xs text-slate-400">
          {step}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400">{title}</span>
          <span className="mt-1 flex items-start gap-2 text-base font-medium leading-snug">
            <span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${toneDot[tone]}`} />
            <span>{headline}</span>
          </span>
        </span>
        <span className={`mt-1 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden>
          ▾
        </span>
      </button>
      {open && <div className="border-t border-slate-800 px-4 pb-4 pt-3">{children}</div>}
    </section>
  );
}
