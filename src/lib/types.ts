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
  stocks: { headline: string; today: StockIdea[]; week: StockIdea[]; sample?: boolean };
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
