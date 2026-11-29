/**
 * Rule-based stock scoring for the "Stocks to Watch" shortlists. No AI.
 * All weights and thresholds live in src/config/settings.ts → SETTINGS.scoring.
 * Wording is always "notable activity to monitor": never buy/sell advice.
 */
import { SETTINGS } from "@/config/settings";
import type { Bias, EarningsResult, SectorPerf, StockIdea, Tone } from "./types";
import type { StockData } from "./sources/stocks";
import { addDays, formatUkDay } from "./time";

const S = SETTINGS.scoring;
type Mode = "today" | "week";
type Factor = keyof typeof S.today;

export interface UpcomingEarnings {
  symbol: string;
  date: string;
  time?: string;
}

export interface ScoredHeadline {
  headline: string;
  tags: string[];
  datetime: string;
  source: string;
}

export interface ScoreContext {
  /** UK date YYYY-MM-DD */
  today: string;
  now: Date;
  watchlist: string[];
  sectors: SectorPerf[];
  macroTone: Tone;
  earnings: UpcomingEarnings[];
  /** High-impact economic events (CPI, jobs, Fed…) by UK date. */
  highImpactDates: string[];
  news: ScoredHeadline[];
  results: EarningsResult[];
  /** Does this headline mention this ticker? (injected so scoring stays pure) */
  mentions: (headline: string, ticker: string) => boolean;
}

const STRONG_TAGS = ["Upgrade", "Downgrade", "Guidance", "M&A", "Regulation", "Earnings"];
const DEFENSIVE = ["XLV", "XLP", "XLU", "XLRE"];
const SECTOR_NAME: Record<string, string> = {
  XLK: "Tech", XLC: "Comms", XLY: "Discretionary", XLF: "Financials", XLI: "Industrials", XLE: "Energy",
  XLB: "Materials", XLV: "Health care", XLP: "Staples", XLU: "Utilities", XLRE: "Property",
};

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const pct = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`;
const hoursAgo = (iso: string, now: Date) => (now.getTime() - new Date(iso).getTime()) / 3_600_000;
const timeWord = (t?: string) => (t?.startsWith("Before") ? "before US open" : t?.startsWith("After") ? "after US close" : t ? t.toLowerCase() : "");

interface FactorResult {
  score: number; // 0..1, or null if no data
  available: boolean;
  /** Clause used in the one-sentence reason. */
  clause?: string;
  /** A weak clause (e.g. "in the news") is only used when there's nothing better to say. */
  weak?: boolean;
  /** Short catalyst label. */
  catalyst?: string;
  /** Contribution to bias: positive = bullish. */
  bias?: number;
}

function moveFactor(d: StockData): FactorResult {
  const a = Math.abs(d.changePct);
  const dir = d.changePct >= 0 ? "Up" : "Down";
  return {
    available: true,
    score: clamp01(a / S.movePctFull),
    clause: a >= 0.5 ? `${dir} ${a.toFixed(1)}%` : undefined,
    bias: d.changePct >= 2 * S.biasMovePct ? 2 : d.changePct >= S.biasMovePct ? 1 : d.changePct <= -2 * S.biasMovePct ? -2 : d.changePct <= -S.biasMovePct ? -1 : 0,
  };
}

function volumeFactor(d: StockData): FactorResult {
  if (d.volumeRatio == null) return { available: false, score: 0 };
  const s = clamp01((d.volumeRatio - 1) / (S.volumeRatioFull - 1));
  const clause = d.volumeBasis === "today" ? `on ${d.volumeRatio.toFixed(1)}× normal volume` : `on ${d.volumeRatio.toFixed(1)}× usual volume (10-day avg)`;
  return { available: true, score: s, clause: s >= 0.25 ? clause : undefined };
}

function rangeFactor(d: StockData): FactorResult {
  if (!d.yearHigh || !d.yearLow) return { available: false, score: 0 };
  const fromHigh = ((d.yearHigh - d.price) / d.yearHigh) * 100;
  const fromLow = ((d.price - d.yearLow) / d.yearLow) * 100;
  const span = S.farRangePct - S.nearRangePct;
  const sHigh = clamp01((S.farRangePct - Math.max(fromHigh, 0)) / span);
  const sLow = clamp01((S.farRangePct - Math.max(fromLow, 0)) / span);
  if (sHigh >= sLow && sHigh > 0)
    return { available: true, score: sHigh, clause: fromHigh <= 0.5 ? "at a 52-week high" : `${fromHigh.toFixed(0)}% below its 52-week high`, catalyst: "Near 52-week high", bias: fromHigh <= S.nearRangePct ? 1 : 0 };
  if (sLow > 0)
    return { available: true, score: sLow, clause: fromLow <= 0.5 ? "at a 52-week low" : `${fromLow.toFixed(0)}% above its 52-week low`, catalyst: "Near 52-week low", bias: fromLow <= S.nearRangePct ? -1 : 0 };
  return { available: true, score: 0 };
}

function topDownFactor(d: StockData, ctx: ScoreContext): FactorResult {
  const sec = ctx.sectors.find((s) => s.symbol === d.sector);
  if (!sec || ctx.sectors.length === 0) return { available: false, score: 0 };
  const maxAbs = Math.max(0.3, ...ctx.sectors.map((s) => Math.abs(s.changePct)));
  const strength = clamp01(Math.abs(sec.changePct) / maxAbs);
  const stockDir = Math.abs(d.changePct) < 0.2 ? Math.sign(sec.changePct) : Math.sign(d.changePct);
  const aligned = stockDir === Math.sign(sec.changePct) && sec.changePct !== 0;
  let score = aligned ? strength : 0;
  // Macro bonus: risk-on favours rising cyclicals; risk-off favours defensives (or falling cyclicals).
  const defensive = DEFENSIVE.includes(sec.symbol);
  if (aligned && ctx.macroTone === "positive" && !defensive && sec.changePct > 0) score += 0.2;
  if (aligned && ctx.macroTone === "negative" && ((defensive && sec.changePct > 0) || (!defensive && sec.changePct < 0))) score += 0.2;
  const name = SECTOR_NAME[sec.symbol] ?? sec.name;
  const rank = ctx.sectors.findIndex((s) => s.symbol === sec.symbol);
  const leading = rank < 3 && sec.changePct > 0;
  const lagging = rank >= ctx.sectors.length - 3 && sec.changePct < 0;
  return {
    available: true,
    score: clamp01(score),
    clause: aligned && (leading || lagging) ? `${name} ${leading ? "leading" : "lagging"} (${pct(sec.changePct)})` : undefined,
    catalyst: aligned && leading ? `${name} sector strength` : aligned && lagging ? `${name} sector weakness` : undefined,
    bias: Math.abs(sec.changePct) >= 0.3 ? Math.sign(sec.changePct) : 0,
  };
}

function catalystFactor(d: StockData, ctx: ScoreContext, mode: Mode): FactorResult {
  const t = d.symbol;
  // On Sat/Sun/Mon, "today" looks back over the weekend to the last US session (Friday).
  const weekday = new Date(`${ctx.today}T12:00:00Z`).getUTCDay(); // 0 Sun … 6 Sat
  const weekend = weekday === 0 || weekday === 1 || weekday === 6;
  const newsWindowH = mode === "today" ? (weekend ? 72 : 24) : weekend ? 96 : 48;
  const resultDays = mode === "today" ? (weekend ? 4 : 2) : 7;
  const earningsToday = ctx.earnings.find((e) => e.symbol === t && e.date === ctx.today);
  if (mode === "today" && earningsToday)
    return { available: true, score: 1, clause: `reports earnings today ${timeWord(earningsToday.time)}`.trim(), catalyst: `Earnings today ${timeWord(earningsToday.time)}`.trim() };

  const result = ctx.results.find((r) => r.symbol === t && r.date >= addDays(ctx.today, -resultDays));
  const myNews = ctx.news.filter((n) => hoursAgo(n.datetime, ctx.now) <= newsWindowH && ctx.mentions(n.headline, t));
  const strong = myNews.find((n) => n.tags.some((g) => STRONG_TAGS.includes(g)));
  const newsBias = myNews.reduce((b, n) => b + (n.tags.includes("Upgrade") ? 2 : 0) - (n.tags.includes("Downgrade") ? 2 : 0), 0);

  if (result && (result.verdict === "beat" || result.verdict === "miss")) {
    const day = formatUkDay(result.date).split(" ")[0];
    return {
      available: true,
      score: mode === "today" ? 0.9 : 0.6,
      clause: `after an earnings ${result.verdict} (${day})`,
      catalyst: `Earnings ${result.verdict} ${day}`,
      bias: (result.verdict === "beat" ? 1 : -1) + newsBias,
    };
  }
  if (strong) {
    const tag = strong.tags.find((g) => STRONG_TAGS.includes(g))!;
    const word = tag === "M&A" ? "deal" : tag.toLowerCase();
    return {
      available: true,
      score: mode === "today" ? 0.8 : 0.7,
      clause: `after ${/^[aeiou]/i.test(word) ? "an" : "a"} ${word} headline`,
      catalyst: `${tag} (${strong.source})`,
      bias: newsBias,
    };
  }
  if (myNews.length > 0) return { available: true, score: mode === "today" ? 0.4 : 0.3, clause: "in the news", weak: true, catalyst: `In the news (${myNews[0].source})`, bias: newsBias };
  return { available: true, score: 0 };
}

function eventsFactor(d: StockData, ctx: ScoreContext, mode: Mode): FactorResult {
  const t = d.symbol;
  const from = mode === "today" ? addDays(ctx.today, 1) : ctx.today;
  const to = mode === "today" ? addDays(ctx.today, 3) : addDays(ctx.today, 7);
  const e = ctx.earnings.find((x) => x.symbol === t && x.date >= from && x.date <= to);
  if (e) {
    const day = formatUkDay(e.date).split(" ")[0];
    return { available: true, score: mode === "week" ? 1 : 0.6, clause: `earnings due ${day}`, catalyst: `Earnings ${day} ${timeWord(e.time)}`.trim() };
  }
  const rateSensitive = d.sector && (S.rateSensitiveSectors as readonly string[]).includes(d.sector);
  const macroDay = ctx.highImpactDates.find((x) => x >= ctx.today && x <= (mode === "today" ? ctx.today : to));
  if (rateSensitive && macroDay) return { available: true, score: 0.5, clause: "rate-sensitive ahead of key data", catalyst: "Rate-sensitive ahead of key data" };
  return { available: true, score: 0 };
}

const LABEL: Record<Factor, string> = { move: "Move", volume: "Volume", catalyst: "Catalyst", topDown: "Top-down fit", range: "52-wk range", events: "Events" };

export function scoreStock(d: StockData, ctx: ScoreContext, mode: Mode): StockIdea {
  const w = S[mode];
  const f: Record<Factor, FactorResult> = {
    move: moveFactor(d),
    volume: volumeFactor(d),
    catalyst: catalystFactor(d, ctx, mode),
    topDown: topDownFactor(d, ctx),
    range: rangeFactor(d),
    events: eventsFactor(d, ctx, mode),
  };
  const keys = Object.keys(w) as Factor[];
  const availW = keys.filter((k) => f[k].available).reduce((s, k) => s + w[k], 0) || 1;
  const contrib = (k: Factor) => (f[k].available ? (100 * w[k] * f[k].score) / availW : 0);
  const onList = ctx.watchlist.includes(d.symbol);
  const raw = keys.reduce((s, k) => s + contrib(k), 0);
  const score = Math.min(100, Math.round(raw + (onList ? S.watchlistBoost : 0)));

  // Bias: add up the bullish/bearish signals.
  const net = keys.reduce((s, k) => s + (f[k].bias ?? 0), 0);
  const earningsAhead = f.events.catalyst?.startsWith("Earnings") || f.catalyst.catalyst?.startsWith("Earnings today");
  let bias: Bias = net >= 2 ? "bullish" : net <= -2 ? "bearish" : "watch";
  if (earningsAhead && Math.abs(net) < 3) bias = "watch";

  // Reason: "Up 3.5% on 1.9× normal volume after an upgrade headline; Tech leading (+1.4%)."
  // Lead = move + volume + a real catalyst; then up to two context clauses, separated by semicolons.
  const strongCatalyst = f.catalyst.clause && !f.catalyst.weak && f.catalyst.score > 0.15 ? f.catalyst.clause : undefined;
  const lead = [f.move.clause, f.volume.clause, strongCatalyst].filter(Boolean).join(" ");
  const others = (["topDown", "range", "events"] as Factor[])
    .filter((k) => f[k].clause && f[k].score > 0.15)
    .sort((a, b) => contrib(b) - contrib(a))
    .slice(0, 2)
    .map((k) => f[k].clause!);
  let parts = [lead, ...others].filter(Boolean);
  if (parts.length === 0 && f.catalyst.clause) parts = [f.catalyst.clause];
  let reason = parts.join("; ");
  if (!reason) reason = "Steady, but scores on the factors below";
  reason = reason.charAt(0).toUpperCase() + reason.slice(1) + ".";

  const catalyst =
    f.catalyst.catalyst ?? f.events.catalyst ?? f.topDown.catalyst ?? f.range.catalyst ?? (f.volume.score > 0.5 ? "Unusual volume" : Math.abs(d.changePct) >= 2 ? "Large price move" : "No single catalyst");

  return {
    ticker: d.symbol,
    name: d.name ?? d.symbol,
    score,
    reason,
    catalyst,
    bias,
    watchlist: onList || undefined,
    breakdown: [
      ...keys.filter((k) => f[k].available && contrib(k) >= 0.5).map((k) => ({ label: LABEL[k], points: Math.round(contrib(k)) })),
      ...(onList ? [{ label: "Watchlist", points: S.watchlistBoost }] : []),
    ],
  };
}

export function buildShortlists(stocks: StockData[], ctx: ScoreContext) {
  const rank = (mode: Mode) =>
    stocks
      .map((d) => scoreStock(d, ctx, mode))
      .filter((s) => s.score >= S.minScore)
      .sort((a, b) => b.score - a.score || a.ticker.localeCompare(b.ticker))
      .slice(0, S.maxPerList);
  const today = rank("today");
  const week = rank("week");
  const top = today[0];
  const headline =
    today.length === 0
      ? "No stocks with notable activity to monitor right now"
      : `${today.length} stock${today.length === 1 ? "" : "s"} with notable activity to monitor today; top: ${top.ticker} (${top.bias})`;
  return { today, week, headline };
}
