/**
 * "Why did this move?": simple, explainable rules that suggest the likely reason for a big one-day move.
 * Pure functions so they can be tested. They never claim to know the cause for certain.
 *
 * In plain words, in this order:
 * 1. Results: the company reported results in the last few days → that's almost always the reason.
 * 2. News: a recent headline about it matches a known kind of price-moving news (a deal, an analyst
 *    rating change, a new outlook, a drug approval, legal trouble…) → a possible reason.
 * 3. Its sector: the sector's ETF moved the same way and by a similar amount → it moved with its sector.
 * 4. The market: the whole market moved a lot the same way → it moved with the market.
 * 5. Otherwise: no clear reason found.
 */
import type { NewsItem } from "@/lib/types";

export type Confidence = "clear" | "possible" | "unclear";

export interface MoveInput {
  symbol: string;
  name: string;
  sector?: string;
  changePct: number;
  /** % below the 52-week high (negative), if known. */
  fromHigh?: number | null;
  /** Today's move of the stock's sector ETF and of the S&P 500 (SPY). */
  sectorEtf?: { symbol: string; changePct: number } | null;
  marketPct?: number | null;
  /** Latest results reported in the last few days, if any. */
  results?: { date: string; verdict: "beat" | "miss" | "in line" | "no estimate"; summary: string } | null;
  /** Recent headlines about this company, newest first. */
  news: NewsItem[];
}

export interface MoveReason {
  confidence: Confidence;
  /** One line: the likely reason. */
  reason: string;
  /** Supporting facts. */
  points: string[];
  /** The headline the reason is based on, if any (shown first). */
  keyHeadline?: string;
}

export const NEWS_KINDS: { kind: string; re: RegExp }[] = [
  { kind: "Takeover or deal news", re: /\b(acquir\w*|takeover|merger|merge|buyout|agrees? to buy|offer to buy|deal to buy|bid for|deal to acquire|spin[- ]?off|divest\w*)\b/i },
  { kind: "Analyst rating change", re: /\b(upgrade[sd]?|downgrade[sd]?|price target|initiates?|initiated|outperform|underperform|overweight|underweight|buy rating|sell rating)\b/i },
  { kind: "New outlook from the company", re: /\b(guidance|outlook|forecasts?|raises|cuts|lowers|warns?|profit warning)\b/i },
  { kind: "Drug or regulator news", re: /\b(FDA|approval|approves|approved|clears|trial|recall|EMA)\b/i },
  { kind: "Legal or regulatory trouble", re: /\b(lawsuit|sued|probe|investigation|SEC|DOJ|antitrust|fine[ds]?|settle\w*|subpoena)\b/i },
  { kind: "Leadership change", re: /\b(CEO|CFO|chief executive|resign\w*|steps down|stepping down|appoint\w*|succe\w*)\b/i },
  { kind: "New contract or partnership", re: /\b(contract|orders?|partnership|partners with|agreement|wins|awarded)\b/i },
  { kind: "Results news", re: /\b(earnings|results|quarter|quarterly|revenue|profit|sales)\b/i },
];

const sign = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1)}%`;
const updown = (v: number) => (v >= 0 ? "rose" : "fell");

/** The kind of news a headline is, if it's a known price-moving kind. */
export function newsKind(headline: string): string | null {
  return NEWS_KINDS.find((k) => k.re.test(headline))?.kind ?? null;
}

export function explainMove(m: MoveInput): MoveReason {
  const up = m.changePct >= 0;
  const points: string[] = [];
  const s = m.sectorEtf;
  if (s) {
    const gap = m.changePct - s.changePct;
    points.push(
      Math.abs(gap) < 1
        ? `Its sector ${updown(s.changePct)} about the same (${s.symbol} ${sign(s.changePct)})`
        : `Its sector ${updown(s.changePct)} ${sign(s.changePct)} (${s.symbol}), so it ${gap > 0 ? "did better" : "did worse"} by ${Math.abs(gap).toFixed(1)} points`,
    );
  }
  if (m.marketPct != null) points.push(`The S&P 500 ${updown(m.marketPct)} ${sign(m.marketPct)}`);
  if (m.fromHigh != null && m.fromHigh <= -20) points.push(`Now ${Math.abs(m.fromHigh).toFixed(0)}% below its 52-week high`);
  else if (m.fromHigh != null && m.fromHigh > -1 && up) points.push("At or near its highest price of the past year");

  // 1. Results.
  if (m.results) {
    const r = m.results;
    const surprising = (r.verdict === "beat" && !up) || (r.verdict === "miss" && up);
    const verdictText = r.verdict === "beat" ? "beat expectations" : r.verdict === "miss" ? "missed expectations" : r.verdict === "in line" ? "were in line with expectations" : "were out";
    return {
      confidence: surprising ? "possible" : "clear",
      reason: surprising
        ? `Results ${verdictText}, but the shares ${updown(m.changePct)}: investors were probably reacting to the outlook or the details`
        : `Results ${verdictText}`,
      points: [r.summary, ...points],
    };
  }

  // 2. News.
  for (const k of NEWS_KINDS) {
    const hit = m.news.find((n) => k.re.test(n.headline));
    if (hit) return { confidence: "possible", reason: k.kind, points, keyHeadline: hit.headline };
  }

  // 3. Its sector.
  if (s && Math.sign(s.changePct) === Math.sign(m.changePct) && Math.abs(s.changePct) >= 1 && Math.abs(m.changePct - s.changePct) <= Math.max(1.5, Math.abs(m.changePct) / 2)) {
    return { confidence: "possible", reason: `Moved with its sector: ${m.sector ?? "the sector"} ${updown(s.changePct)} as a whole`, points };
  }

  // 4. The market.
  if (m.marketPct != null && Math.abs(m.marketPct) >= 1 && Math.sign(m.marketPct) === Math.sign(m.changePct)) {
    return { confidence: "possible", reason: `Moved with the whole market, which ${updown(m.marketPct)} ${sign(m.marketPct)}`, points };
  }

  // 5. Nothing found.
  return {
    confidence: "unclear",
    reason: m.news.length
      ? "No clear reason in the latest headlines"
      : "No news found about it in the last few days",
    points: [...points, "Moves without news can come from big investors buying or selling, or knock-on effects from similar companies"],
  };
}
