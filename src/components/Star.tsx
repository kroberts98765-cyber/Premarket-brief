"use client";

import { useBrief } from "@/components/BriefProvider";
import { ETF_SETTINGS } from "@/config/etfs";
import { SETTINGS } from "@/config/settings";

/**
 * A small star for adding a stock to your watchlist (or an ETF to My ETFs) straight from a card.
 * It stops its taps from reaching the card, so it doesn't also flip the card or swipe a carousel.
 */
export function Star({ symbol, etf = false, className = "" }: { symbol: string; etf?: boolean; className?: string }) {
  const { watchlist, myEtfs, setWatchlist, setMyEtfs, showToast } = useBrief();
  const list = etf ? myEtfs : watchlist;
  if (!list) return null;
  const max = etf ? ETF_SETTINGS.myEtfsMax : SETTINGS.scoring.watchlistMax;
  const listName = etf ? "My ETFs" : "your watchlist";
  const on = list.includes(symbol);
  const full = !on && list.length >= max;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `Remove ${symbol} from ${listName}` : `Add ${symbol} to ${listName}`}
      title={on ? `On ${listName}` : full ? `${listName} is full (${max})` : `Add to ${listName}`}
      onPointerDown={stop}
      onPointerUp={stop}
      onKeyDown={stop}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (full) {
          showToast(`${etf ? "My ETFs is" : "Your watchlist is"} full (${max}). Remove one first.`, false);
          return;
        }
        (etf ? setMyEtfs : setWatchlist)(on ? list.filter((s) => s !== symbol) : [...list, symbol]);
        showToast(on ? `Removed ${symbol} from ${listName}` : `★ Added ${symbol} to ${listName}`, true);
      }}
      className={`-m-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[13px] leading-none transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-accent-400/60 ${on ? "text-copper-300" : "text-slate-500 hover:text-slate-300"} ${className}`}
    >
      <span aria-hidden="true">{on ? "★" : "☆"}</span>
    </button>
  );
}
