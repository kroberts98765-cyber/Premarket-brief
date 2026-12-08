export type Tone = "positive" | "negative" | "neutral" | "mixed";
export type Impact = "High" | "Medium" | "Low";
export type Bias = "bullish" | "bearish" | "watch";

/** One stat tile inside a card, e.g. "US 10-year yield / 4.32% / +5 bp". */
export interface DetailItem {
  label: string;
  value?: string;
  note?: string;
  tone?: Tone;
  /** Where the number came from and how fresh it is, e.g. "Finnhub · SPY proxy". */
  source?: string;
}

/** A filtered news headline. */
export interface NewsItem {
  headline: string;
  source: string;
  /** ISO timestamp */
  datetime: string;
  url?: string;
  /** A few sentences from the source, shown as a preview when the headline is tapped. */
  summary?: string;
  /** Why it was kept, e.g. ["Rates"] or ["NVDA", "Upgrade"] */
  tags: string[];
  watchlist?: boolean;
}

/** A company's latest reported quarter vs expectations. */
export interface EarningsResult {
  symbol: string;
  date: string;
  hour?: string;
  epsActual: number;
  epsEstimate?: number;
  revenueActual?: number;
  revenueEstimate?: number;
  /** Rule-based verdict on EPS vs estimate. */
  verdict: "beat" | "miss" | "in line" | "no estimate";
  /** One readable line, e.g. "EPS $3.60 vs $3.47 est. (+3.7%) · Revenue $11.8bn vs $11.6bn est." */
  summary: string;
  watchlist?: boolean;
}

export type Trend = "Uptrend" | "Downtrend" | "Mixed" | "n/a";

/** One row in the ETFs & Indices section. */
export interface EtfRow {
  symbol: string;
  name: string;
  /** Present when the row shows something to look at; false = no data right now. */
  available: boolean;
  price?: number;
  changePct?: number;
  yearHigh?: number;
  yearLow?: number;
  /** Where the price sits in its 52-week range, 0 (low) to 100 (high). */
  rangePct?: number;
  /** % below the 52-week high (negative number, or 0 at a high). */
  fromHighPct?: number;
  /** % above (+) or below (−) the 50-day / 200-day average (indices). */
  vs50?: number;
  vs200?: number;
  /** Price returns in % (ETFs). */
  ret1w?: number;
  ret1m?: number;
  ret3m?: number;
  ret6m?: number;
  ret1y?: number;
  ytd?: number;
  /** Small trend line (about 6 months), from the saved price history. */
  spark?: number[];
  /** Note shown under the trend line, e.g. "Trend line: SPY". */
  sparkNote?: string;
  trend: Trend;
  /** One rule-based line, e.g. "Uptrend, 3% below its 52-week high". */
  view: string;
  /** e.g. "FMP · delayed" or "Finnhub · EWJ stand-in". */
  source: string;
  /** Long-term figures still to come (provider asked us to slow down). */
  pending?: boolean;
}

export interface EtfSection {
  generatedAt: string;
  headline: string;
  tone: Tone;
  groups: { id: string; title: string; rows: EtfRow[] }[];
  notes: string[];
  sample?: boolean;
}

export interface SectorPerf {
  symbol: string;
  name: string;
  changePct: number;
}

export interface Section {
  headline: string;
  tone: Tone;
  items: DetailItem[];
  notes?: string[];
  sectors?: SectorPerf[];
  /** Filtered headlines for this card (max 5). */
  news?: NewsItem[];
  /** True when this section is showing made-up sample data. */
  sample?: boolean;
}

export interface StockIdea {
  ticker: string;
  name: string;
  score: number;
  reason: string;
  catalyst: string;
  bias: Bias;
  watchlist?: boolean;
  /** Points per factor, e.g. [{ label: "Move", points: 18 }] */
  breakdown?: { label: string; points: number }[];
}

export interface CalendarEvent {
  /** ISO date, YYYY-MM-DD */
  date: string;
  /** UK time, e.g. "13:30", if known */
  time?: string;
  title: string;
  region?: string;
  impact: Impact;
  kind: "economic" | "earnings" | "central-bank";
  /** Ticker, for earnings rows. */
  symbol?: string;
  /** Extra line, e.g. "Forecast 3.1% · Previous 3.0%" or "EPS est. $1.23". */
  detail?: string;
  /** True when this company is on your watchlist. */
  watchlist?: boolean;
}

export interface SourceStatus {
  name: string;
  /** ok = working, failed = tried and broke, off = no key added / not used yet */
  state: "ok" | "failed" | "off";
  sample: boolean;
  /** Plain-English delay label, e.g. "Previous close (~1 day behind)" */
  delay: string;
  detail?: string;
}

export interface Briefing {
  generatedAt: string;
  /** True when EVERYTHING on screen is sample data. */
  sampleMode: boolean;
  macro: Section;
  markets: Section;
  stocks: {
    headline: string;
    today: StockIdea[];
    week: StockIdea[];
    /** True while the shortlist itself is sample data (until Stage 5). */
    sample?: boolean;
    news?: NewsItem[];
    results?: EarningsResult[];
  };
  calendar: {
    headline: string;
    today: CalendarEvent[];
    thisWeek: CalendarEvent[];
    next2Weeks: CalendarEvent[];
    notes?: string[];
    sample?: boolean;
  };
  sources: SourceStatus[];
}
