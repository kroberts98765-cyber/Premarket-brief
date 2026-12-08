"use client";

import { useState } from "react";
import type { NewsItem } from "@/lib/types";

/**
 * One headline. Tapping it opens a short preview (the first lines the news source provides) with a
 * link to read the full article on the publisher's site. Full articles can't be shown inside the app:
 * they belong to the publishers (copyright), many sit behind paywalls, and most sites block being
 * shown inside other apps.
 */
export function NewsHeadline({ item, meta, compact = false }: { item: NewsItem; meta: React.ReactNode; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation(); // don't close the tile this sits in
          setOpen((o) => !o);
        }}
        className="flex w-full items-start gap-2 text-left"
      >
        <span className={`min-w-0 flex-1 text-sm leading-snug ${open ? "text-white" : "text-slate-100"}`}>{item.headline}</span>
        <span aria-hidden className={`mt-0.5 shrink-0 text-xs text-slate-500 transition-transform duration-200 ${open ? "rotate-180" : ""}`}>
          ▾
        </span>
      </button>
      <div className={`mt-1 ${compact ? "text-[10px]" : "text-[11px]"} flex flex-wrap items-center gap-1.5 text-slate-500`}>{meta}</div>
      {open && (
        <div className="animate-drop mt-2.5 rounded-xl bg-black/20 p-3 ring-1 ring-white/10" onClick={(e) => e.stopPropagation()}>
          <p className="mb-1 text-[10px] font-medium uppercase tracking-[0.18em] text-slate-500">Preview</p>
          {item.summary ? (
            <p className="text-[13px] leading-relaxed text-slate-300">{item.summary}</p>
          ) : (
            <p className="text-xs text-slate-500">{item.source} didn&apos;t send a preview for this one.</p>
          )}
          {item.url ? (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2.5 inline-flex items-center gap-1 rounded-full bg-white/5 px-3 py-1.5 text-xs text-accent-300 ring-1 ring-white/10 active:bg-white/10"
            >
              Read the full article on {item.source} <span aria-hidden>↗</span>
            </a>
          ) : (
            <p className="mt-2 text-[10px] text-slate-500">No link to the full article was provided.</p>
          )}
        </div>
      )}
    </div>
  );
}
