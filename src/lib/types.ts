export type Tone = "positive" | "negative" | "neutral" | "mixed";
export type Impact = "High" | "Medium" | "Low";
export type Bias = "bullish" | "bearish" | "watch";

/** One line of detail inside a card, e.g. "S&P 500  +0.4%". */
export interface DetailItem {
  label: string;
  value?: string;
  note?: string;
  tone?: Tone;
}

export interface Section {
  headline: string;
  tone: Tone;
  items: DetailItem[];
  notes?: string[];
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
  kind: "economic" | "earnings";
}

export interface SourceStatus {
  name: string;
  ok: boolean;
  sample: boolean;
  /** Plain-English delay label, e.g. "15-min delayed" */
  delay: string;
  error?: string;
}

export interface Briefing {
  generatedAt: string;
  sampleMode: boolean;
  macro: Section;
  markets: Section;
  stocks: { headline: string; today: StockIdea[]; week: StockIdea[] };
  calendar: {
    headline: string;
    today: CalendarEvent[];
    thisWeek: CalendarEvent[];
    next2Weeks: CalendarEvent[];
  };
  sources: SourceStatus[];
}
