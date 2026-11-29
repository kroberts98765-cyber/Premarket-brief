import { SETTINGS } from "@/config/settings";
import type { SectorPerf } from "./types";
import { Recorder } from "./sources/http";
import { finnhubQuote, fmpQuote, fmpTreasury10y, fredSeries, type Quote } from "./sources/quotes";

export type InstrumentKey = "spx" | "ndx" | "dji" | "ftse" | "vix" | "us10y" | "dxy" | "oil" | "gold" | "gbpusd";

type Step =
  | { p: "fmp"; symbol: string }
  | { p: "fmpTreasury" }
  | { p: "finnhub"; symbol: string; via?: string }
  | { p: "fred"; series: string };

export interface Instrument {
  key: InstrumentKey;
  label: string;
  /** How to show the change: percent, basis points (yields) or points (VIX). */
  changeAs: "pct" | "bp" | "pts";
  /** Tried in order until one works. Real index first, then an ETF stand-in, then FRED's daily close. */
  chain: Step[];
}

export const INSTRUMENTS: Instrument[] = [
  { key: "spx", label: "S&P 500", changeAs: "pct", chain: [{ p: "fmp", symbol: "^GSPC" }, { p: "finnhub", symbol: "SPY", via: "SPY proxy" }, { p: "fred", series: "SP500" }] },
  { key: "ndx", label: "Nasdaq", changeAs: "pct", chain: [{ p: "fmp", symbol: "^IXIC" }, { p: "finnhub", symbol: "QQQ", via: "QQQ proxy" }, { p: "fred", series: "NASDAQCOM" }] },
  { key: "dji", label: "Dow Jones", changeAs: "pct", chain: [{ p: "fmp", symbol: "^DJI" }, { p: "finnhub", symbol: "DIA", via: "DIA proxy" }, { p: "fred", series: "DJIA" }] },
  { key: "ftse", label: "FTSE 100", changeAs: "pct", chain: [{ p: "fmp", symbol: "^FTSE" }, { p: "finnhub", symbol: "EWU", via: "EWU UK-stocks proxy" }] },
  { key: "vix", label: "VIX (fear gauge)", changeAs: "pts", chain: [{ p: "fmp", symbol: "^VIX" }, { p: "fred", series: "VIXCLS" }] },
  { key: "us10y", label: "US 10-year yield", changeAs: "bp", chain: [{ p: "fmpTreasury" }, { p: "fred", series: "DGS10" }] },
  { key: "dxy", label: "Dollar index", changeAs: "pct", chain: [{ p: "finnhub", symbol: "UUP", via: "UUP dollar proxy" }, { p: "fred", series: "DTWEXBGS" }] },
  { key: "oil", label: "Oil (WTI)", changeAs: "pct", chain: [{ p: "fmp", symbol: "CLUSD" }, { p: "finnhub", symbol: "USO", via: "USO proxy" }, { p: "fred", series: "DCOILWTICO" }] },
  { key: "gold", label: "Gold", changeAs: "pct", chain: [{ p: "fmp", symbol: "GCUSD" }, { p: "finnhub", symbol: "GLD", via: "GLD proxy" }] },
  { key: "gbpusd", label: "GBP/USD", changeAs: "pct", chain: [{ p: "fmp", symbol: "GBPUSD" }, { p: "finnhub", symbol: "OANDA:GBP_USD" }, { p: "fred", series: "DEXUSUK" }] },
];

export interface Keys {
  finnhub?: string;
  fmp?: string;
  fred?: string;
}

export interface MarketSnapshot {
  quotes: Partial<Record<InstrumentKey, Quote>>;
  sectors: SectorPerf[];
}

async function runChain(inst: Instrument, keys: Keys, rec: Recorder): Promise<Quote | null> {
  for (const step of inst.chain) {
    try {
      let q: Quote | null = null;
      if (step.p === "fmp" && keys.fmp) q = await fmpQuote(step.symbol, keys.fmp, rec);
      else if (step.p === "fmpTreasury" && keys.fmp) q = await fmpTreasury10y(keys.fmp, rec);
      else if (step.p === "finnhub" && keys.finnhub) q = await finnhubQuote(step.symbol, keys.finnhub, rec, step.via);
      else if (step.p === "fred" && keys.fred) q = await fredSeries(step.series, keys.fred, rec);
      if (q) return q;
    } catch {
      /* one broken step never breaks the chain */
    }
  }
  return null;
}

export async function fetchMarketSnapshot(keys: Keys, rec: Recorder): Promise<MarketSnapshot> {
  const quotes: MarketSnapshot["quotes"] = {};
  const quoteJobs = INSTRUMENTS.map(async (inst) => {
    const q = await runChain(inst, keys, rec);
    if (q) quotes[inst.key] = q;
  });

  const sectors: SectorPerf[] = [];
  const sectorJobs = keys.finnhub
    ? SETTINGS.sectors.map(async (s) => {
        const q = await finnhubQuote(s.symbol, keys.finnhub!, rec).catch(() => null);
        if (q) sectors.push({ symbol: s.symbol, name: s.name, changePct: q.changePct });
      })
    : [];

  await Promise.allSettled([...quoteJobs, ...sectorJobs]);
  sectors.sort((a, b) => b.changePct - a.changePct);
  return { quotes, sectors };
}
