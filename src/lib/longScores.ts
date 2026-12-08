/**
 * Long-term scores (0–100) for every S&P 500 stock: Value, Quality, Growth, Momentum, an Overall
 * score and a Risk level. Pure functions, no network. Explained in plain English on /scores.
 *
 * How a score works: each measure (e.g. P/E) is turned into a percentile: 80 means "better than
 * 80% of the companies it's compared with". A factor's score is the average of its measures.
 * Value and Quality compare a company with its own sector (a bank and a software firm are
 * valued very differently); Growth and Momentum compare it with the whole S&P 500.
 */
import type { TickerStats } from "@/lib/store/stats";

export interface LongScore {
  overall: number | null;
  value: number | null;
  quality: number | null;
  growth: number | null;
  momentum: number | null;
  risk: "Low" | "Medium" | "High" | null;
  /** One plain-English line per factor. */
  reasons: { value?: string; quality?: string; growth?: string; momentum?: string; risk?: string };
  /** Who Value and Quality were compared with, e.g. "Information Technology" or "the S&P 500". */
  peers: string;
}

export interface ScoreInput {
  symbol: string;
  sector: string;
  stats: TickerStats;
  metric: Record<string, unknown> | null;
}

type Dir = 1 | -1; // 1 = higher is better
interface Measure {
  key: string;
  dir: Dir;
  get: (x: ScoreInput) => number | null;
}

const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};
const m = (k: string) => (x: ScoreInput) => num(x.metric?.[k]);

const pe = (x: ScoreInput) => num(x.metric?.peTTM) ?? num(x.metric?.peBasicExclExtraTTM);
const de = (x: ScoreInput) => num(x.metric?.["totalDebt/totalEquityQuarterly"]) ?? num(x.metric?.["totalDebt/totalEquityAnnual"]);
const vs200 = (x: ScoreInput) => (x.stats.avg200 ? (x.stats.price / x.stats.avg200 - 1) * 100 : null);

const FACTORS: Record<"value" | "quality" | "growth" | "momentum", { bySector: boolean; measures: Measure[] }> = {
  value: {
    bySector: true,
    measures: [
      // Earnings yield (1 ÷ P/E): loss-makers rank at the bottom.
      { key: "earningsYield", dir: 1, get: (x) => { const p = pe(x); return p == null ? null : p > 0 ? 1 / p : -1; } },
      { key: "pb", dir: -1, get: (x) => { const v = num(x.metric?.pbAnnual) ?? num(x.metric?.pbQuarterly); return v != null && v > 0 ? v : null; } },
      { key: "ps", dir: -1, get: (x) => { const v = num(x.metric?.psTTM) ?? num(x.metric?.psAnnual); return v != null && v > 0 ? v : null; } },
    ],
  },
  quality: {
    bySector: true,
    measures: [
      { key: "roe", dir: 1, get: m("roeTTM") },
      { key: "margin", dir: 1, get: m("netProfitMarginTTM") },
      { key: "debt", dir: -1, get: (x) => { const v = de(x); return v != null && v >= 0 ? v : null; } },
    ],
  },
  growth: {
    bySector: false,
    measures: [
      { key: "revTTM", dir: 1, get: m("revenueGrowthTTMYoy") },
      { key: "epsTTM", dir: 1, get: m("epsGrowthTTMYoy") },
      { key: "rev3y", dir: 1, get: m("revenueGrowth3Y") },
      { key: "eps3y", dir: 1, get: m("epsGrowth3Y") },
    ],
  },
  momentum: {
    bySector: false,
    measures: [
      { key: "ret1y", dir: 1, get: (x) => x.stats.ret1y ?? null },
      { key: "ret6m", dir: 1, get: (x) => x.stats.ret6m ?? null },
      { key: "ret3m", dir: 1, get: (x) => x.stats.ret3m ?? null },
      { key: "vs200", dir: 1, get: vs200 },
    ],
  },
};

/** Minimum measures a factor needs; minimum peers before a sector comparison is used. */
const MIN_MEASURES = 2;
const MIN_PEERS = 12;

/** Percentile (0–100) of each value within its list; ties share the average rank. */
export function percentiles(values: number[]): number[] {
  const n = values.length;
  if (n === 1) return [50];
  const order = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const out = new Array<number>(n);
  let k = 0;
  while (k < n) {
    let j = k;
    while (j + 1 < n && order[j + 1].v === order[k].v) j++;
    const rank = (k + j) / 2; // 0-based average rank
    for (let t = k; t <= j; t++) out[order[t].i] = (rank / (n - 1)) * 100;
    k = j + 1;
  }
  return out;
}

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const h = s.length >> 1;
  return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
};

const round = (v: number) => Math.round(v);
const p0 = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(0)}%`;

/** Score every stock. ETFs are not scored (they're baskets: there's no single company to judge). */
export function scoreAll(inputs: ScoreInput[]): Map<string, LongScore> {
  const stocks = inputs.filter((x) => x.stats.kind === "stock");
  const factorScores = new Map<string, Partial<Record<keyof typeof FACTORS, number>>>();
  const peersOf = new Map<string, string>();

  for (const [name, f] of Object.entries(FACTORS) as [keyof typeof FACTORS, (typeof FACTORS)[keyof typeof FACTORS]][]) {
    // percentile per stock per measure
    const perStock = new Map<string, number[]>();
    for (const meas of f.measures) {
      const groups = new Map<string, ScoreInput[]>();
      const withValue = stocks.filter((x) => meas.get(x) != null);
      for (const x of withValue) {
        const sectorPeers = withValue.filter((y) => y.sector === x.sector).length;
        const g = f.bySector && x.sector && sectorPeers >= MIN_PEERS ? x.sector : "*";
        if (f.bySector && name === "value") peersOf.set(x.symbol, g === "*" ? "the S&P 500" : g);
        if (!groups.has(g)) groups.set(g, []);
        groups.get(g)!.push(x);
      }
      for (const members of groups.values()) {
        const vals = members.map((x) => meas.get(x)! * meas.dir);
        const ps = percentiles(vals);
        members.forEach((x, i) => {
          if (!perStock.has(x.symbol)) perStock.set(x.symbol, []);
          perStock.get(x.symbol)!.push(ps[i]);
        });
      }
    }
    for (const [sym, ps] of perStock) {
      if (ps.length < MIN_MEASURES) continue;
      const cur = factorScores.get(sym) ?? {};
      cur[name] = round(ps.reduce((a, b) => a + b, 0) / ps.length);
      factorScores.set(sym, cur);
    }
  }

  // Sector medians for the reasons.
  const sectorMedian = (sector: string, get: (x: ScoreInput) => number | null) =>
    median(stocks.filter((x) => x.sector === sector).map(get).filter((v): v is number => v != null && v > 0));

  const out = new Map<string, LongScore>();
  for (const x of stocks) {
    const f = factorScores.get(x.symbol) ?? {};
    const parts = [f.value, f.quality, f.growth, f.momentum].filter((v): v is number => v != null);
    const beta = num(x.metric?.beta);
    const risk: LongScore["risk"] = beta == null ? null : beta < 0.8 ? "Low" : beta <= 1.2 ? "Medium" : "High";
    out.set(x.symbol, {
      overall: parts.length >= 3 ? round(parts.reduce((a, b) => a + b, 0) / parts.length) : null,
      value: f.value ?? null,
      quality: f.quality ?? null,
      growth: f.growth ?? null,
      momentum: f.momentum ?? null,
      risk,
      reasons: reasonsFor(x, f, beta, sectorMedian),
      peers: peersOf.get(x.symbol) ?? (x.sector || "the S&P 500"),
    });
  }
  return out;
}

function reasonsFor(
  x: ScoreInput,
  f: Partial<Record<keyof typeof FACTORS, number>>,
  beta: number | null,
  sectorMedian: (sector: string, get: (x: ScoreInput) => number | null) => number | null,
): LongScore["reasons"] {
  const r: LongScore["reasons"] = {};
  const sector = x.sector || "its sector";

  if (f.value != null) {
    const p = pe(x);
    const typical = sectorMedian(x.sector, pe);
    if (p != null && p <= 0) r.value = "Made a loss over the last year, so it can't look cheap on profits.";
    else if (p != null && typical) {
      const word = p < typical * 0.85 ? "cheaper than most of" : p > typical * 1.15 ? "pricier than most of" : "priced about in line with";
      r.value = `P/E ${p.toFixed(0)} vs about ${typical.toFixed(0)} typical in ${sector}: ${word} its sector.`;
    } else r.value = f.value >= 60 ? `Looks cheaper than most of ${sector} on what it owns and sells.` : f.value <= 40 ? `Looks pricier than most of ${sector} on what it owns and sells.` : `Priced about in line with ${sector}.`;
  }

  if (f.quality != null) {
    const bits: string[] = [];
    const margin = num(x.metric?.netProfitMarginTTM);
    const roe = num(x.metric?.roeTTM);
    const d = de(x);
    if (margin != null) bits.push(margin > 0 ? `keeps ${margin.toFixed(0)}¢ of each $1 of sales as profit` : "is losing money on its sales");
    if (roe != null && roe > 0) bits.push(`makes ${roe.toFixed(0)}% a year on its owners' money`);
    if (d != null && d >= 0) bits.push(d < 0.5 ? "has little debt" : d <= 2 ? "has moderate debt" : "has a lot of debt");
    r.quality = bits.length ? `${bits.join(", ").replace(/^./, (c) => c.toUpperCase())}.` : undefined;
  }

  if (f.growth != null) {
    const rev = num(x.metric?.revenueGrowthTTMYoy);
    const eps = num(x.metric?.epsGrowthTTMYoy);
    const bits = [rev != null && `sales ${p0(rev)}`, eps != null && `profit per share ${p0(eps)}`].filter(Boolean);
    r.growth = bits.length ? `${(bits.join(" and ") as string).replace(/^./, (c) => c.toUpperCase())} on a year ago.` : f.growth >= 60 ? "Growing faster than most S&P 500 companies over recent years." : "Growing more slowly than most S&P 500 companies.";
  }

  if (f.momentum != null) {
    const s = x.stats;
    const bits = [s.ret1y != null && `${p0(s.ret1y)} over a year`, s.ret6m != null && `${p0(s.ret6m)} over 6 months`].filter(Boolean) as string[];
    const v = vs200(x);
    if (v != null) bits.push(v >= 0 ? "above its 200-day average" : "below its 200-day average");
    r.momentum = bits.length ? `${bits.join(", ").replace(/^./, (c) => c.toUpperCase())}.` : undefined;
  }

  if (beta != null) r.risk = beta < 0.8 ? `Beta ${beta.toFixed(2)}: tends to move less than the market.` : beta <= 1.2 ? `Beta ${beta.toFixed(2)}: tends to move roughly with the market.` : `Beta ${beta.toFixed(2)}: tends to swing more than the market.`;
  return r;
}

/** A word for a score, used in labels: 70+ strong, 30 or less weak. */
export const scoreWord = (v: number | null) => (v == null ? "n/a" : v >= 70 ? "Strong" : v >= 55 ? "Above average" : v > 45 ? "Average" : v > 30 ? "Below average" : "Weak");
