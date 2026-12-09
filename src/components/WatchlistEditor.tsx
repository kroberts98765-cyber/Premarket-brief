"use client";

import { useState } from "react";
import { useBrief } from "@/components/BriefProvider";

const VALID = /^[A-Z][A-Z0-9.\-]{0,9}$/;

export default function WatchlistEditor({
  list,
  max,
  onChange,
  title = "Your watchlist",
  help = "Watchlist stocks get a score boost and their own company news.",
  noun = "stocks",
  example = "AMZN",
  startOpen = false,
}: {
  list: string[];
  max: number;
  onChange: (next: string[]) => void;
  title?: string;
  help?: string;
  noun?: string;
  example?: string;
  startOpen?: boolean;
}) {
  const [draft, setDraft] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [open, setOpen] = useState(startOpen);
  const { listsSavedTo } = useBrief();

  const add = () => {
    const items = draft
      .toUpperCase()
      .split(/[\s,]+/)
      .map((s) => s.replace(/^\$/, ""))
      .filter(Boolean);
    if (items.length === 0) return;
    const bad = items.filter((s) => !VALID.test(s));
    const next = [...list];
    for (const s of items) if (VALID.test(s) && !next.includes(s)) next.push(s);
    if (next.length > max) {
      setMsg(`Maximum ${max} ${noun}. Remove one first.`);
      return;
    }
    setMsg(bad.length ? `Skipped: ${bad.join(", ")} (use US tickers like ${example})` : null);
    setDraft("");
    onChange(next);
  };

  return (
    <div className="mt-4 rounded-2xl bg-white/[0.03] p-3">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center justify-between gap-2 text-left">
        <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">
          {title} <span className="normal-case tracking-normal text-slate-500">({list.length}/{max})</span>
        </span>
        <span className="text-xs text-accent-300">{open ? "Done" : "Edit"}</span>
      </button>
      {!open && <p className="mt-1.5 truncate text-sm text-slate-200">{list.join(" · ") || "Empty"}</p>}
      {open && (
      <>
      <p className="mb-2 mt-1 text-[10px] text-slate-500">{help}</p>
      <ul className="flex flex-wrap gap-1.5">
        {list.map((t) => (
          <li key={t}>
            <button
              type="button"
              onClick={() => onChange(list.filter((x) => x !== t))}
              aria-label={`Remove ${t} from watchlist`}
              className="flex items-center gap-1.5 rounded-full bg-white/10 py-1 pl-3 pr-2 text-sm text-slate-100 ring-1 ring-white/15 active:bg-white/20"
            >
              {t}
              <span className="text-xs text-slate-400" aria-hidden>
                ✕
              </span>
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="text-sm text-slate-500">Empty. Add a ticker below.</li>}
      </ul>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={`Add ticker, e.g. ${example}`}
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-full bg-black/30 px-4 py-2 text-sm uppercase outline-none ring-1 ring-white/10 placeholder:normal-case placeholder:text-slate-500 focus:ring-accent-400"
        />
        <button type="submit" className="rounded-full bg-white/10 px-4 py-2 text-sm text-slate-100 ring-1 ring-white/10 active:bg-white/20">
          Add
        </button>
      </form>
      {msg && <p className="mt-2 text-xs text-copper-300">{msg}</p>}
      <p className="mt-2 text-[10px] text-slate-500">
        {listsSavedTo === "account" ? "Saved to your account: the same on all your devices." : listsSavedTo === "device" ? "Saved on this device only (the database isn't connected)." : "Saving…"} Tap a ticker to remove it. Changes refresh the briefing.
      </p>
      </>
      )}
    </div>
  );
}
