/**
 * The ticker universe: which stocks and ETFs the app tracks.
 * Data lives in src/data/universe/ (edit those files to add or remove tickers).
 * `priority` decides loading order in the ingestion queue (lower = sooner); your watchlist always
 * goes first at run time, then the largest companies.
 */
import { US_LARGE } from "@/data/universe/usLarge";
import { UK_LARGE } from "@/data/universe/ukLarge";
import { TOP_ETFS } from "@/data/universe/etfs";
import { LARGE_CAPS, MEGA_CAPS } from "@/config/calendar";
import { ETF_GROUPS } from "@/config/etfs";

export interface UniverseItem {
  symbol: string;
  name: string;
  country: "US" | "UK";
  kind: "stock" | "etf";
  sector?: string;
  assetClass?: string;
  indexName: string;
  priority: number;
}

/** Bump when the lists change, so the app knows the database copy needs a sync. */
export const UNIVERSE_VERSION = "2026-12-07b";

/**
 * UK-listed tickers (".L") are switched off: the free Finnhub and FMP plans don't cover them
 * (coverage check, 7 Dec 2026). Set to true if you move to a data plan that includes the LSE.
 */
export const INCLUDE_UK_LISTINGS = false;

/** ETFs the Sectors, ETFs and Indices pages show (incl. index stand-ins): loaded early so their history arrives first. */
const PAGE_ETFS = new Set(ETF_GROUPS.flatMap((g) => g.items.flatMap((i) => [i.symbol, i.proxy ?? ""])).filter(Boolean));
const CORE_ETFS = ["SPY", "QQQ", "IWM", "DIA", "VOO", "VTI", "TLT", "GLD", "EEM", "VGK", "EWU", "EWJ"];

function parse(line: string) {
  const [symbol, name, third] = line.split("|");
  return { symbol: symbol.trim().toUpperCase(), name: name.trim(), third: third?.trim() };
}

export function buildUniverse(): UniverseItem[] {
  const out: UniverseItem[] = [];
  const seen = new Set<string>();
  const add = (item: UniverseItem) => {
    if (seen.has(item.symbol)) return;
    seen.add(item.symbol);
    out.push(item);
  };
  for (const line of US_LARGE) {
    const { symbol, name, third } = parse(line);
    const priority = MEGA_CAPS.includes(symbol) ? 10 : LARGE_CAPS.includes(symbol) ? 20 : 40;
    add({ symbol, name, country: "US", kind: "stock", sector: third, indexName: "S&P 500", priority });
  }
  for (const line of INCLUDE_UK_LISTINGS ? UK_LARGE : []) {
    const { symbol, name, third } = parse(line);
    add({ symbol, name, country: "UK", kind: "stock", sector: third, indexName: "FTSE 100", priority: 50 });
  }
  for (const line of TOP_ETFS) {
    const { symbol, name, third } = parse(line);
    if (!INCLUDE_UK_LISTINGS && symbol.endsWith(".L")) continue;
    add({
      symbol,
      name,
      country: symbol.endsWith(".L") ? "UK" : "US",
      kind: "etf",
      assetClass: third,
      indexName: "ETF",
      priority: CORE_ETFS.includes(symbol) || PAGE_ETFS.has(symbol) ? 15 : 60,
    });
  }
  return out.sort((a, b) => a.priority - b.priority || a.symbol.localeCompare(b.symbol));
}

export function universeSummary(items = buildUniverse()) {
  const count = (f: (i: UniverseItem) => boolean) => items.filter(f).length;
  return {
    total: items.length,
    usStocks: count((i) => i.country === "US" && i.kind === "stock"),
    ukStocks: count((i) => i.country === "UK" && i.kind === "stock"),
    usEtfs: count((i) => i.country === "US" && i.kind === "etf"),
    ukEtfs: count((i) => i.country === "UK" && i.kind === "etf"),
  };
}
