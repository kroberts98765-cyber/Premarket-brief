/**
 * 1–2 year shortlist: for each sector, the best long-term scorers that pass a few safety checks,
 * each with plain-English reasons and warning flags. Pure functions so they can be tested.
 *
 * In plain words:
 * - Only stocks with an Overall score of 55+ (above average), a Quality score of 50+ (a decent business for its sector)
 *   and a price trend that isn't clearly down (below both its 50- and 200-day averages) can be picked.
 * - In each sector they're ranked by Overall score; the top few make the list.
 * - Each sector also shows its sector ETF, for owning the whole sector instead of picking a company.
 */
import type { ScreenRow } from "@/lib/screener";
import { SECTOR_ETF } from "@/lib/store/stats";

export const SHORTLIST = {
  perSector: 5,
  minQuality: 50,
  /** Overall score needed: above average, so a weak sector doesn't fill its list with so-so names. */
  minOverall: 55,
  /** Results within this many days get a warning flag. */
  earningsDays: 14,
};

export interface Pick {
  row: ScreenRow;
  reasons: string[];
  flags: string[];
  /** Next results date (YYYY-MM-DD) if within the warning window. */
  earnings?: string;
}

export interface SectorShortlist {
  sector: string;
  etf: ScreenRow | null;
  picks: Pick[];
  /** How many stocks in the sector could be scored, and how many passed the checks. */
  scored: number;
  passed: number;
}

const has = (v: number | null | undefined): v is number => v != null && Number.isFinite(v);

export function passes(r: ScreenRow, cfg = SHORTLIST): boolean {
  return r.k === "stock" && has(r.o) && r.o >= cfg.minOverall && has(r.q) && r.q >= cfg.minQuality && r.trend !== "down";
}

/** Up to three short reasons, strongest first. */
export function reasonsFor(r: ScreenRow): string[] {
  const out: [number, string][] = [];
  if (has(r.q) && r.q >= 70) out.push([r.q, has(r.margin) && r.margin > 0 ? `Very profitable for its sector (keeps ${r.margin.toFixed(0)}¢ of each $1 of sales)` : "A strong business for its sector"]);
  else if (has(r.q) && r.q >= 55) out.push([r.q - 10, "Profitable and sound for its sector"]);
  if (has(r.v) && r.v >= 65) out.push([r.v, has(r.pe) && r.pe > 0 ? `Cheap for its sector (P/E ${r.pe.toFixed(1)})` : "Cheap for its sector"]);
  else if (has(r.v) && r.v >= 45) out.push([r.v - 15, "Fairly priced for its sector"]);
  if (has(r.gr) && r.gr >= 65) out.push([r.gr, has(r.growth) && r.growth > 0 ? `Sales growing ${r.growth.toFixed(0)}% a year` : "Growing faster than most companies"]);
  if (has(r.mo) && r.mo >= 70) out.push([r.mo - 5, has(r.y1) && r.y1 > 0 ? `Price up ${r.y1.toFixed(0)}% over the past year` : "Price trending up"]);
  if (has(r.dy) && r.dy >= 3) out.push([60, `Pays a ${r.dy.toFixed(1)}% dividend`]);
  if (r.risk === "Low") out.push([55, "Tends to move less than the market"]);
  return out
    .sort((a, b) => b[0] - a[0])
    .slice(0, 3)
    .map((x) => x[1]);
}

const dayGap = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86400_000);

/** Things to know before buying. */
export function flagsFor(r: ScreenRow, earnings: string | undefined, today: string): string[] {
  const out: string[] = [];
  if (earnings) {
    const d = dayGap(today, earnings);
    out.push(d <= 0 ? "Results due today: the price can jump either way" : `Results due in ${d} day${d === 1 ? "" : "s"}: the price can jump either way`);
  }
  if ((has(r.pe) && r.pe > 0 && r.pe < 5) || (has(r.margin) && r.margin > 60))
    out.push("Unusual figures (very low P/E or very high profit margin): often a one-off gain such as selling part of the business, so check the details");
  if (r.risk === "High") out.push(has(r.beta) ? `Higher risk: tends to move ${r.beta.toFixed(1)}× as much as the market` : "Higher risk: tends to move more than the market");
  if (has(r.v) && r.v < 30) out.push("Expensive for its sector");
  if (has(r.fromHigh) && r.fromHigh <= -25) out.push(`${Math.abs(r.fromHigh).toFixed(0)}% below its 52-week high`);
  if (has(r.mo) && r.mo < 30) out.push("Price trend has been weak");
  if (r.trend === "mixed") out.push("Trend is mixed: above one of its averages, below the other");
  return out;
}

/** Build the shortlist. `earnings` maps symbol → next results date. */
export function buildSectors(rows: ScreenRow[], earnings: Map<string, string>, today: string, cfg = SHORTLIST): SectorShortlist[] {
  const etfBySector = new Map<string, ScreenRow>();
  for (const [etf, sector] of Object.entries(SECTOR_ETF)) {
    const r = rows.find((x) => x.s === etf);
    if (r) etfBySector.set(sector, r);
  }
  const bySector = new Map<string, ScreenRow[]>();
  for (const r of rows) {
    if (r.k !== "stock" || !r.g) continue;
    const list = bySector.get(r.g) ?? [];
    list.push(r);
    bySector.set(r.g, list);
  }
  const limit = (d?: string) => (d && d >= today && dayGap(today, d) <= cfg.earningsDays ? d : undefined);
  return [...bySector.entries()]
    .map(([sector, list]) => {
      const scored = list.filter((r) => has(r.o));
      const ok = scored.filter((r) => passes(r, cfg)).sort((a, b) => (b.o ?? 0) - (a.o ?? 0) || (b.q ?? 0) - (a.q ?? 0) || a.s.localeCompare(b.s));
      const picks = ok.slice(0, cfg.perSector).map((row) => {
        const e = limit(earnings.get(row.s));
        return { row, reasons: reasonsFor(row), flags: flagsFor(row, e, today), earnings: e };
      });
      return { sector, etf: etfBySector.get(sector) ?? null, picks, scored: scored.length, passed: ok.length };
    })
    .filter((s) => s.scored > 0)
    .sort((a, b) => a.sector.localeCompare(b.sector));
}
