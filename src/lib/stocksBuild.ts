import { SETTINGS } from "@/config/settings";
import { LARGE_CAPS, MEGA_CAPS } from "@/config/calendar";
import { COMPANY_NAMES } from "@/config/news";
import { TICKER_SECTOR } from "@/config/sectors";
import type { Keys } from "./market";
import type { Recorder } from "./sources/http";
import { finnhubQuote } from "./sources/quotes";
import { finnhubMetrics, finnhubProfile, fmpBatchQuotes, type StockData } from "./sources/stocks";
import { buildShortlists, type ScoreContext } from "./scoring";

const S = SETTINGS.scoring;

/** Stocks to scan, most important first: watchlist, this week's reporters, mega caps, recent reporters, large caps. */
export function pickUniverse(watchlist: string[], earningsSymbols: string[], recentResultSymbols: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of [...watchlist, ...earningsSymbols, ...MEGA_CAPS, ...recentResultSymbols, ...LARGE_CAPS]) {
    const t = s.toUpperCase();
    if (t === "GOOG" && seen.has("GOOGL")) continue; // same company
    if (!seen.has(t)) {
      seen.add(t);
      out.push(t);
    }
  }
  return out;
}

async function viaFinnhub(symbols: string[], key: string, rec: Recorder): Promise<StockData[]> {
  const rows = await Promise.all(
    symbols.map(async (sym) => {
      const [q, m] = await Promise.all([finnhubQuote(sym, key, rec).catch(() => null), finnhubMetrics(sym, key, rec).catch(() => null)]);
      if (!q) return null;
      const d: StockData = {
        symbol: sym,
        price: q.price,
        changePct: q.changePct,
        volumeRatio: m?.volumeRatio,
        volumeBasis: m?.volumeRatio ? "10-day" : undefined,
        yearHigh: m?.yearHigh,
        yearLow: m?.yearLow,
        provider: "finnhub",
      };
      return d;
    }),
  );
  return rows.filter((r): r is StockData => !!r);
}

/** Fetch data for the universe: one FMP batch call if available, otherwise Finnhub for the top N. */
export async function fetchStocks(universe: string[], watchlist: string[], keys: Keys, rec: Recorder): Promise<StockData[] | null> {
  let data: StockData[] | null = null;
  if (keys.fmp) data = await fmpBatchQuotes(universe.slice(0, S.universeMaxFmp), keys.fmp, rec).catch(() => null);
  if (!data && keys.finnhub) data = await viaFinnhub(universe.slice(0, S.universeMaxFinnhub), keys.finnhub, rec);
  if (!data || data.length === 0) return null;

  // Sector and name: built-in list first; look up unknown watchlist stocks from Finnhub (cached 30 days).
  await Promise.all(
    data.map(async (d) => {
      d.sector = TICKER_SECTOR[d.symbol];
      d.name = d.name ?? COMPANY_NAMES[d.symbol]?.[0];
      if ((!d.sector || !d.name) && watchlist.includes(d.symbol) && keys.finnhub) {
        const p = await finnhubProfile(d.symbol, keys.finnhub, rec).catch(() => null);
        d.sector = d.sector ?? p?.sector;
        d.name = d.name ?? p?.name;
      }
    }),
  );
  return data;
}

export async function buildStocks(
  keys: Keys,
  rec: Recorder,
  ctx: Omit<ScoreContext, "mentions"> & { mentions: ScoreContext["mentions"] },
) {
  const universe = pickUniverse(
    ctx.watchlist,
    ctx.earnings.map((e) => e.symbol),
    ctx.results.map((r) => r.symbol),
  );
  const data = await fetchStocks(universe, ctx.watchlist, keys, rec);
  if (!data) return null;
  return { ...buildShortlists(data, ctx), scanned: data.length };
}
