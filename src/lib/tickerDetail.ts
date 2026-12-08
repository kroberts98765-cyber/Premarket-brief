/**
 * The stock / ETF detail page's figures and plain-English notes. Pure functions (no network),
 * so they can be tested. Uses the saved price history plus Finnhub's saved key figures.
 */
import type { TickerStats } from "@/lib/store/stats";
import type { LongScore } from "@/lib/longScores";

export interface KeyFigure {
  label: string;
  value: string;
  /** One plain-English line about what this number says for this company. */
  read: string;
}

export interface EarningsQuarter {
  period: string;
  actual: number | null;
  estimate: number | null;
  surprisePct: number | null;
}

export interface TickerDetail {
  ok: boolean;
  problem?: string;
  sample?: boolean;
  symbol: string;
  name: string;
  kind: "stock" | "etf";
  sector?: string;
  assetClass?: string;
  stats?: TickerStats;
  /** Live price on top of the saved data, when available. */
  live?: { price: number; changePct: number };
  figures: KeyFigure[];
  note: string[];
  /** Average daily volume, last 10 days vs last 3 months (1.5 = 50% busier than usual). */
  volumeRatio?: number;
  nextEarnings?: { date: string; hour?: string; epsEstimate?: number | null } | null;
  earnings?: EarningsQuarter[];
  /** Long-term scores (stocks only). */
  scores?: LongScore;
  /** Short "About" description. */
  about?: About;
  /** S&P 500 (SPY) returns for comparison. */
  benchmark?: { ret1m?: number; ret1y?: number; ytd?: number };
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const pct = (v: number, d = 1) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(d)}%`;
const plain = (v: number, d = 1) => `${Math.abs(v).toFixed(d)}%`;

export function bigMoney(millions: number): string {
  if (millions >= 1_000_000) return `$${(millions / 1_000_000).toFixed(2)}tn`;
  if (millions >= 1_000) return `$${(millions / 1_000).toFixed(1)}bn`;
  return `$${Math.round(millions)}m`;
}

/** The key figures that matter most, each with a one-line plain-English reading. */
export function keyFigures(metric: Record<string, unknown> | null | undefined, kind: "stock" | "etf"): KeyFigure[] {
  if (!metric) return [];
  const m = metric;
  const out: KeyFigure[] = [];

  const cap = num(m.marketCapitalization);
  if (cap && kind === "stock") {
    const size = cap >= 200_000 ? "a mega-cap: one of the biggest companies in the world" : cap >= 10_000 ? "a large company" : cap >= 2_000 ? "a mid-sized company" : "a smaller company";
    out.push({ label: "Company size", value: bigMoney(cap), read: `The whole company is valued at ${bigMoney(cap)}: ${size}.` });
  }

  const pe = num(m.peTTM) ?? num(m.peBasicExclExtraTTM) ?? num(m.peExclExtraTTM);
  if (kind === "stock") {
    if (pe === undefined || pe <= 0) {
      if (pe !== undefined) out.push({ label: "P/E ratio", value: "n/a", read: "Not meaningful: the company made a loss over the last year." });
    } else {
      const read =
        pe < 15
          ? "Cheap-looking compared with the typical S&P 500 company (about 20–25). Sometimes that's a bargain, sometimes a warning."
          : pe <= 30
            ? "Around the typical level for a large US company (about 20–25)."
            : "Expensive-looking: investors are paying up because they expect strong growth.";
      out.push({ label: "P/E ratio", value: pe.toFixed(1), read: `Investors pay $${pe.toFixed(0)} for each $1 of yearly profit. ${read}` });
    }
  }

  const dy = num(m.currentDividendYieldTTM) ?? num(m.dividendYieldIndicatedAnnual);
  if (dy !== undefined) {
    out.push({
      label: "Dividend yield",
      value: dy > 0 ? plain(dy, 2) : "None",
      read: dy > 0 ? `Pays out about ${plain(dy, 1)} of its price each year as dividends${dy >= 4 ? " (a high payer)" : ""}.` : "Pays no dividend: any return comes from the price rising.",
    });
  }

  const rev = num(m.revenueGrowthTTMYoy);
  if (rev !== undefined && kind === "stock") {
    out.push({
      label: "Sales growth",
      value: pct(rev),
      read: rev >= 15 ? "Sales are growing fast compared with a year ago." : rev >= 3 ? "Sales are growing steadily." : rev >= -3 ? "Sales are roughly flat on a year ago." : "Sales are shrinking compared with a year ago.",
    });
  }

  const eps = num(m.epsGrowthTTMYoy);
  if (eps !== undefined && kind === "stock") {
    out.push({
      label: "Profit growth (per share)",
      value: pct(eps),
      read: eps >= 15 ? "Profit per share is growing fast." : eps >= 0 ? "Profit per share is growing." : "Profit per share has fallen on a year ago.",
    });
  }

  const margin = num(m.netProfitMarginTTM);
  if (margin !== undefined && kind === "stock") {
    out.push({
      label: "Profit margin",
      value: plain(margin),
      read:
        margin <= 0
          ? "The company is currently losing money on its sales."
          : `Keeps about ${Math.round(margin)} cents of every $1 of sales as profit${margin >= 20 ? " (very profitable)" : margin < 5 ? " (thin margins)" : ""}.`,
    });
  }

  const roe = num(m.roeTTM);
  if (roe !== undefined && kind === "stock") {
    out.push({
      label: "Return on equity",
      value: plain(roe),
      read: roe >= 15 ? "Makes strong profits from the money its owners have put in (a sign of a quality business)." : roe > 0 ? "Makes modest profits from the money its owners have put in." : "Not currently making a profit on its owners' money.",
    });
  }

  const de = num(m["totalDebt/totalEquityQuarterly"]) ?? num(m["totalDebt/totalEquityAnnual"]);
  if (de !== undefined && kind === "stock") {
    out.push({
      label: "Debt to equity",
      value: de.toFixed(2),
      read: de < 0.5 ? "Little debt compared with what it owns." : de <= 2 ? "A moderate amount of debt." : "A lot of debt compared with what it owns: higher risk if business slows.",
    });
  }

  const beta = num(m.beta);
  if (beta !== undefined) {
    out.push({
      label: "Beta (swinginess)",
      value: beta.toFixed(2),
      read: beta > 1.2 ? `Tends to move about ${beta.toFixed(1)}× as much as the market: bigger ups and downs.` : beta < 0.8 ? "Tends to move less than the market: steadier." : "Tends to move roughly in line with the market.",
    });
  }
  return out;
}

/** Volume lately vs usual, from the saved key figures. */
export function volumeRatio(metric: Record<string, unknown> | null | undefined): number | undefined {
  const v10 = num(metric?.["10DayAverageTradingVolume"]);
  const v3m = num(metric?.["3MonthAverageTradingVolume"]);
  return v10 && v3m ? v10 / v3m : undefined;
}

const dayName = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** "What's happening" lines for one ticker, written by simple rules from the data. */
export function tickerNote(d: Pick<TickerDetail, "stats" | "live" | "volumeRatio" | "nextEarnings" | "benchmark" | "kind">, today = new Date()): string[] {
  const s = d.stats;
  if (!s) return [];
  const lines: string[] = [];
  const price = d.live?.price ?? s.price;
  const change = d.live?.changePct ?? s.changePct;

  if (change != null) lines.push(Math.abs(change) < 0.05 ? "Little changed on the day." : `${change > 0 ? "Up" : "Down"} ${plain(change, 2)} on the day.`);

  if (s.avg50 && s.avg200) {
    const a50 = price > s.avg50;
    const a200 = price > s.avg200;
    lines.push(
      a50 && a200
        ? "Trading above both its 50-day and 200-day average prices: an uptrend."
        : !a50 && !a200
          ? "Trading below both its 50-day and 200-day average prices: a downtrend."
          : a200
            ? "Below its 50-day average but above its 200-day: a dip within a longer uptrend."
            : "Above its 50-day average but below its 200-day: bouncing within a longer downtrend.",
    );
  }

  if (s.yearHigh && s.yearLow) {
    const fromHigh = (price / s.yearHigh - 1) * 100;
    lines.push(
      fromHigh > -2
        ? "At or near its highest price of the past year."
        : price <= s.yearLow * 1.02
          ? "At or near its lowest price of the past year."
          : `${plain(fromHigh, 0)} below its highest price of the past year.`,
    );
  }

  if (s.ret1y != null) {
    let line = `${s.ret1y >= 0 ? "Up" : "Down"} ${plain(s.ret1y, 0)} over the past year`;
    const b = d.benchmark?.ret1y;
    if (b != null) {
      const gap = s.ret1y - b;
      line += Math.abs(gap) < 2 ? `, about the same as the S&P 500 (${pct(b, 0)}).` : gap > 0 ? `, ahead of the S&P 500 (${pct(b, 0)}).` : `, behind the S&P 500 (${pct(b, 0)}).`;
    } else line += ".";
    lines.push(line);
  }

  if (d.volumeRatio && d.volumeRatio >= 1.5) lines.push(`Trading is busier than usual lately (about ${d.volumeRatio.toFixed(1)}× normal volume): something may be going on, so check the news.`);
  else if (d.volumeRatio && d.volumeRatio <= 0.6) lines.push("Trading is quieter than usual lately.");

  const next = d.nextEarnings?.date;
  if (next) {
    const days = Math.round((new Date(`${next}T12:00:00Z`).getTime() - today.getTime()) / 86400_000);
    if (days >= 0 && days <= 21) lines.push(`Reports results on ${dayName(next)}: prices often move more around results.`);
  }
  return lines;
}

export interface About {
  /** First two or three sentences. */
  short: string;
  /** The full description, when longer than `short`. */
  full?: string;
  industry?: string;
  website?: string;
  employees?: number;
  source: string;
}

/** Trim a company description to its first sentences (about 280 characters). */
export function shortAbout(text: string, max = 280): { short: string; full?: string } {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return { short: clean };
  // Sentence ends: ". " followed by a capital letter (avoids "Inc. " and "U.S. " where possible).
  const ends = [...clean.matchAll(/[.!?]\s+(?=[A-Z])/g)].map((m) => m.index! + 1).filter((i) => i >= 60);
  const cut = ends.filter((i) => i <= max).at(-1);
  if (cut) return { short: clean.slice(0, cut).trim(), full: clean };
  return { short: `${clean.slice(0, clean.lastIndexOf(" ", max))}…`, full: clean };
}

/** FMP /profile reply → About; a plain built-in line when the provider has nothing. */
export function aboutFrom(raw: unknown, fallback: { name: string; kind: "stock" | "etf"; sector?: string; assetClass?: string }): About {
  const p = (Array.isArray(raw) ? raw[0] : raw) as Record<string, unknown> | undefined;
  const desc = typeof p?.description === "string" ? p.description.trim() : "";
  if (desc.length >= 40) {
    const emp = Number(p?.fullTimeEmployees);
    const site = typeof p?.website === "string" && /^https?:\/\//i.test(p.website) ? p.website : undefined;
    return {
      ...shortAbout(desc),
      industry: typeof p?.industry === "string" && p.industry ? p.industry : undefined,
      website: site,
      employees: Number.isFinite(emp) && emp > 0 ? emp : undefined,
      source: "Financial Modeling Prep",
    };
  }
  const short =
    fallback.kind === "etf"
      ? `${fallback.name} is an exchange-traded fund (ETF): a ready-made basket of investments you buy and sell like a single share${fallback.assetClass ? `. It sits in the "${fallback.assetClass}" group` : ""}.`
      : `${fallback.name} is one of the large US companies in the S&P 500${fallback.sector ? `, in the ${fallback.sector} sector` : ""}.`;
  return { short, source: "Built-in summary (no description from the data provider)" };
}

/** Finnhub /stock/earnings rows → last 4 quarters, newest first. */
export function earningsFrom(raw: unknown): EarningsQuarter[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((r: Record<string, unknown>) => ({
      period: typeof r.period === "string" ? r.period : "",
      actual: num(r.actual) ?? null,
      estimate: num(r.estimate) ?? null,
      surprisePct: num(r.surprisePercent) ?? null,
    }))
    .filter((q) => q.period)
    .sort((a, b) => b.period.localeCompare(a.period))
    .slice(0, 4);
}
