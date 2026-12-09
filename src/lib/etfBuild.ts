/**
 * ETFs & Indices section: long-term view, written by simple rules (no AI, never "buy"/"sell").
 * Indices: FMP quote (price, 52-week range, 50/200-day averages). ETFs: Finnhub quote + basic financials
 * (52-week range, 3/6/12-month and year-to-date returns, cached for a day).
 */
import { ETF_GROUPS, ETF_SETTINGS, SAMPLE_ETFS, type EtfDef } from "@/config/etfs";
import type { EtfRow, EtfSection, Tone, Trend } from "./types";
import type { Keys } from "./market";
import { Recorder } from "./sources/http";
import { finnhubQuote, fmpQuote } from "./sources/quotes";
import { finnhubMetrics } from "./sources/stocks";
import { loadStore } from "./store/load";
import type { TickerStats } from "./store/stats";

/** Long-term figures from the saved data (Setup & status → Market data). ETFs keep using returns for their trend. */
export function figuresFromStore(s: TickerStats, live?: { price: number; changePct: number } | null): RawFigures {
  const price = live?.price ?? s.price;
  return {
    price,
    changePct: live?.changePct ?? s.changePct ?? 0,
    yearHigh: s.yearHigh != null ? Math.max(s.yearHigh, price) : undefined,
    yearLow: s.yearLow != null ? Math.min(s.yearLow, price) : undefined,
    ret13w: s.ret3m,
    ret26w: s.ret6m,
    ret52w: s.ret1y,
    ytd: s.ytd,
    ret1w: s.ret1w,
    ret1m: s.ret1m,
    spark: s.spark,
  };
}

const shortDate = (d: string | null) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "");

async function storeMap(): Promise<Map<string, TickerStats>> {
  try {
    return (await loadStore()).stats;
  } catch {
    return new Map();
  }
}

/** Indices: borrow the trend line of their stand-in ETF (the shape is the same). */
function withProxySpark(row: EtfRow, def: EtfDef, store: Map<string, TickerStats>): EtfRow {
  const p = def.proxy ? store.get(def.proxy) : undefined;
  return p?.spark ? { ...row, spark: p.spark, sparkNote: `Trend line: ${def.proxy}` } : row;
}

export interface RawFigures {
  price: number;
  changePct: number;
  yearHigh?: number;
  yearLow?: number;
  avg50?: number;
  avg200?: number;
  ret13w?: number;
  ret26w?: number;
  ret52w?: number;
  ytd?: number;
  ret1w?: number;
  ret1m?: number;
  spark?: number[];
}

const pctOf = (a: number, b: number) => (a / b - 1) * 100;
const fmtPct = (n: number, d = 0) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(d)}%`;

function trendOf(a?: number, b?: number): Trend {
  if (a == null || b == null) return "n/a";
  if (a > 0 && b > 0) return "Uptrend";
  if (a < 0 && b < 0) return "Downtrend";
  return "Mixed";
}

/** Turn raw figures into one row with a trend label and a one-line long-term view. */
export function toRow(def: EtfDef, f: RawFigures | null, source: string, pending = false): EtfRow {
  if (!f) return { symbol: def.symbol, name: def.name, available: false, trend: "n/a", view: pending ? "Loading: pull down to refresh in a minute" : "No data right now", source, pending };
  const hasRange = f.yearHigh != null && f.yearLow != null && f.yearHigh > f.yearLow;
  const rangePct = hasRange ? Math.max(0, Math.min(100, ((f.price - f.yearLow!) / (f.yearHigh! - f.yearLow!)) * 100)) : undefined;
  const fromHighPct = f.yearHigh ? Math.min(0, pctOf(f.price, f.yearHigh)) : undefined;
  const vs50 = f.avg50 ? pctOf(f.price, f.avg50) : undefined;
  const vs200 = f.avg200 ? pctOf(f.price, f.avg200) : undefined;

  // Trend: indices use price vs 50- and 200-day averages; ETFs use 6- and 12-month returns.
  let trend = trendOf(vs50, vs200);
  if (trend === "n/a") trend = trendOf(f.ret26w, f.ret52w);

  const near = ETF_SETTINGS.nearRangePct;
  let where = "";
  if (fromHighPct != null && fromHighPct > -0.5) where = "at its 52-week high";
  else if (fromHighPct != null && fromHighPct > -near) where = "near its 52-week high";
  else if (f.yearLow && pctOf(f.price, f.yearLow) < near) where = `near its 52-week low (${Math.abs(fromHighPct ?? 0).toFixed(0)}% below its high)`;
  else if (fromHighPct != null) where = `${Math.abs(fromHighPct).toFixed(0)}% below its 52-week high`;
  const trendWord = trend === "Mixed" ? "Mixed trend" : trend === "n/a" ? "" : trend;
  const view = [trendWord, where].filter(Boolean).join(", ") || "Not enough history to judge the trend";

  return {
    symbol: def.symbol,
    name: def.name,
    available: true,
    price: f.price,
    changePct: f.changePct,
    yearHigh: f.yearHigh,
    yearLow: f.yearLow,
    rangePct,
    fromHighPct,
    vs50,
    vs200,
    ret1w: f.ret1w,
    ret1m: f.ret1m,
    ret3m: f.ret13w,
    ret6m: f.ret26w,
    ret1y: f.ret52w,
    ytd: f.ytd,
    spark: f.spark,
    trend,
    view: view.charAt(0).toUpperCase() + view.slice(1),
    source,
    pending: pending || undefined,
  };
}

/** Headline, tone and context notes across all rows. */
export function summarise(groups: EtfSection["groups"]): Pick<EtfSection, "headline" | "tone" | "notes"> {
  const seen = new Set<string>();
  const rows = groups.flatMap((g) => g.rows).filter((r) => r.available && !seen.has(r.symbol) && seen.add(r.symbol));
  const judged = rows.filter((r) => r.trend !== "n/a");
  const up = judged.filter((r) => r.trend === "Uptrend").length;
  const down = judged.filter((r) => r.trend === "Downtrend").length;
  const byYear = rows.filter((r) => r.ret1y != null).sort((a, b) => b.ret1y! - a.ret1y!);

  let headline = judged.length ? `${up} of ${judged.length} in uptrends` : "Long-term data unavailable right now";
  if (byYear.length >= 2) headline += ` · strongest over 1 year: ${byYear[0].name} ${fmtPct(byYear[0].ret1y!)}`;
  const share = judged.length ? up / judged.length : 0.5;
  const tone: Tone = !judged.length ? "neutral" : share >= 0.6 ? "positive" : down / judged.length >= 0.6 ? "negative" : "mixed";

  const find = (sym: string) => rows.find((r) => r.symbol === sym);
  const notes: string[] = [];
  const spx = find("^GSPC");
  if (spx?.vs200 != null) {
    if (Math.abs(spx.vs200) < 1)
      notes.push(`S&P 500 is right at its 200-day average (${fmtPct(spx.vs200, 1)}): the long-term trend is being tested.`);
    else
      notes.push(`S&P 500 is ${Math.abs(spx.vs200).toFixed(1)}% ${spx.vs200 >= 0 ? "above" : "below"} its 200-day average: long-term uptrend ${spx.vs200 >= 0 ? "intact" : "broken"}.`);
  }
  const spy = find("SPY");
  const iwm = find("IWM");
  if (spy?.ret6m != null && iwm?.ret6m != null && Math.abs(iwm.ret6m - spy.ret6m) >= 3)
    notes.push(
      iwm.ret6m < spy.ret6m
        ? `Small caps lagging the S&P 500 over 6 months (${fmtPct(iwm.ret6m, 1)} vs ${fmtPct(spy.ret6m, 1)}): a narrow, large-cap-led market.`
        : `Small caps beating the S&P 500 over 6 months (${fmtPct(iwm.ret6m, 1)} vs ${fmtPct(spy.ret6m, 1)}): broad participation.`,
    );
  const tlt = find("TLT");
  if (tlt?.ret1y != null && Math.abs(tlt.ret1y) >= 5)
    notes.push(`Long-term Treasuries ${tlt.ret1y < 0 ? "down" : "up"} ${Math.abs(tlt.ret1y).toFixed(0)}% over 1 year: long-term yields have ${tlt.ret1y < 0 ? "risen" : "fallen"}.`);
  const gld = find("GLD");
  if (gld?.ret1y != null && gld.ret1y >= 15) notes.push(`Gold up ${gld.ret1y.toFixed(0)}% over 1 year: strong safe-haven demand.`);
  const regions = ["VGK", "EWU", "EWJ", "EEM", "FXI"].map(find).filter((r): r is EtfRow => !!r && r.ret6m != null).sort((a, b) => b.ret6m! - a.ret6m!);
  if (regions.length >= 3) {
    const a = regions[0];
    const z = regions[regions.length - 1];
    if (a.ret6m! < 0) notes.push(`Regions over 6 months: all down; ${a.name} held up best (${fmtPct(a.ret6m!, 1)}), ${z.name} fell most (${fmtPct(z.ret6m!, 1)}).`);
    else if (z.ret6m! > 0) notes.push(`Regions over 6 months: all up; ${a.name} strongest (${fmtPct(a.ret6m!, 1)}), ${z.name} weakest (${fmtPct(z.ret6m!, 1)}).`);
    else notes.push(`Regions over 6 months: ${a.name} strongest (${fmtPct(a.ret6m!, 1)}), ${z.name} weakest (${fmtPct(z.ret6m!, 1)}).`);
  }
  return { headline, tone, notes };
}

/** Run tasks a few at a time; stop starting new ones once a provider says "too many requests". */
async function inBatches<T, R>(items: T[], size: number, rec: Recorder, fn: (t: T) => Promise<R>): Promise<(R | "skipped")[]> {
  const out: (R | "skipped")[] = [];
  for (let i = 0; i < items.length; i += size) {
    if (rec.rateLimited) {
      out.push(...items.slice(i).map(() => "skipped" as const));
      break;
    }
    out.push(...(await Promise.all(items.slice(i, i + size).map(fn))));
  }
  return out;
}

async function etfFigures(symbol: string, key: string, rec: Recorder): Promise<RawFigures | null> {
  const q = await finnhubQuote(symbol, key, rec).catch(() => null);
  if (!q) return null;
  const m = await finnhubMetrics(symbol, key, rec).catch(() => null);
  return { price: q.price, changePct: q.changePct, yearHigh: m?.yearHigh, yearLow: m?.yearLow, ret13w: m?.ret13w, ret26w: m?.ret26w, ret52w: m?.ret52w, ytd: m?.ytd };
}

export function cleanTickers(raw: string | null | undefined, max: number): string[] {
  if (!raw) return [];
  const list = raw
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^[A-Z][A-Z0-9.\-]{0,9}$/.test(s));
  return [...new Set(list)].slice(0, max);
}

function sampleSection(myEtfs: string[], store: Map<string, TickerStats>): EtfSection {
  const groups = ETF_GROUPS.map((g) => ({
    id: g.id,
    title: g.title,
    rows: g.items
      .map((d) => {
        const sample = SAMPLE_ETFS[d.symbol as keyof typeof SAMPLE_ETFS] as RawFigures | undefined;
        const s = store.get(d.symbol);
        if (g.kind === "index") return sample ? withProxySpark(toRow(d, sample, "Sample data"), d, store) : null;
        if (s) return toRow(d, figuresFromStore(s), "Sample data");
        return sample ? toRow(d, sample, "Sample data") : null;
      })
      .filter((r): r is EtfRow => !!r),
  })).filter((g) => g.rows.length > 0);
  if (myEtfs.length) groups.push({ id: "mine", title: "On your watchlist", rows: myEtfs.map((s) => toRow({ symbol: s, name: s }, null, "Sample mode")) });
  return { generatedAt: new Date().toISOString(), ...summarise(groups), groups, sample: true };
}

export async function buildEtfSection(keys: Keys, myEtfs: string[], rec = new Recorder()): Promise<EtfSection> {
  const store = await storeMap();
  if (process.env.SAMPLE_MODE === "true" || (!keys.finnhub && !keys.fmp)) return sampleSection(myEtfs, store);

  const groups: EtfSection["groups"] = [];
  const mine: (typeof ETF_GROUPS)[number] = { id: "mine", title: "On your watchlist", kind: "etf", items: myEtfs.map((s): EtfDef => ({ symbol: s, name: s })) };
  const allGroups = myEtfs.length ? [...ETF_GROUPS, mine] : ETF_GROUPS;

  // Indices first (FMP, one call each, cached 30 min; shared with the main briefing's index quotes).
  for (const g of allGroups.filter((x) => x.kind === "index")) {
    const rows = await Promise.all(
      g.items.map(async (d): Promise<EtfRow> => {
        if (keys.fmp) {
          const q = await fmpQuote(d.symbol, keys.fmp, rec).catch(() => null);
          if (q) return withProxySpark(toRow(d, q, "FMP · delayed"), d, store);
        }
        const ps = d.proxy ? store.get(d.proxy) : undefined;
        if (ps) return withProxySpark(toRow(d, figuresFromStore(ps), `Saved · ${d.proxy} stand-in · as of ${shortDate(ps.dataAsOf)}`), d, store);
        if (d.proxy && keys.finnhub) {
          const f = await etfFigures(d.proxy, keys.finnhub, rec);
          if (f) return toRow(d, f, `Finnhub · ${d.proxy} stand-in`);
        }
        return toRow(d, null, keys.fmp ? "FMP" : "No index source");
      }),
    );
    groups.push({ id: g.id, title: g.title, rows });
  }

  // ETFs (Finnhub), a few at a time so we stay inside the per-minute limit.
  for (const g of allGroups.filter((x) => x.kind === "etf")) {
    if (!keys.finnhub) {
      groups.push({ id: g.id, title: g.title, rows: g.items.map((d) => toRow(d, null, "Needs a Finnhub key")) });
      continue;
    }
    // Saved figures first (no provider calls); a live Finnhub price on top when the limit allows.
    const results = await inBatches(g.items, ETF_SETTINGS.metricsConcurrency, rec, async (d): Promise<{ row: EtfRow }> => {
      const s = store.get(d.symbol);
      if (s && (s.ret1y != null || s.yearHigh != null)) {
        const live = rec.rateLimited ? null : await finnhubQuote(d.symbol, keys.finnhub!, rec).catch(() => null);
        const src = live ? "Finnhub price · saved history" : `Saved · as of ${shortDate(s.dataAsOf)}`;
        return { row: toRow(d, figuresFromStore(s, live), src) };
      }
      const f = await etfFigures(d.symbol, keys.finnhub!, rec);
      const partial = f != null && f.ret52w == null && f.yearHigh == null && rec.rateLimited;
      return { row: toRow(d, f, "Finnhub · last US price", partial) };
    });
    const rows = g.items.map((d, i) => {
      const r = results[i];
      if (r !== "skipped") return r.row;
      // Skipped because Finnhub asked us to slow down: use saved figures if there are any.
      const s = store.get(d.symbol);
      return s ? toRow(d, figuresFromStore(s), `Saved · as of ${shortDate(s.dataAsOf)}`) : toRow(d, null, "Finnhub", true);
    });
    groups.push({ id: g.id, title: g.title, rows });
  }

  const summary = summarise(groups);
  const notes = [...summary.notes];
  if (groups.some((g) => g.rows.some((r) => r.pending)))
    notes.unshift("Some long-term figures are still loading (the data provider asked us to slow down). Pull down to refresh in a minute; they're then saved for the day.");
  notes.push("Index trends compare the price with its 50- and 200-day averages; ETF trends use 6- and 12-month returns. Research only, not advice.");
  return { generatedAt: new Date().toISOString(), headline: summary.headline, tone: summary.tone, notes, groups };
}
