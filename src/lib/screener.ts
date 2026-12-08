/**
 * Screener rules: one row per tracked ticker, ready-made "ideas" (filters in plain English),
 * and sorting. Pure functions so they can be tested; the page does the filtering in the browser.
 */

export interface ScreenRow {
  s: string;
  n: string;
  k: "stock" | "etf";
  /** Sector (stocks) or asset class (ETFs). */
  g: string;
  price: number;
  d1: number | null;
  w1: number | null;
  m1: number | null;
  m3: number | null;
  y1: number | null;
  ytd: number | null;
  /** % below the 52-week high (0 = at the high, −20 = 20% below). */
  fromHigh: number | null;
  trend: "up" | "down" | "mixed" | null;
  /** Market value in $ millions. */
  cap: number | null;
  pe: number | null;
  dy: number | null;
  growth: number | null;
  margin: number | null;
  beta: number | null;
  /** Long-term scores 0–100 (stocks only). */
  o: number | null;
  v: number | null;
  q: number | null;
  gr: number | null;
  mo: number | null;
  risk: "Low" | "Medium" | "High" | null;
  /** Price line for the cards: about 6 months scaled to whole numbers 0–100 (small to send). */
  spark: number[] | null;
}

export interface Idea {
  id: string;
  label: string;
  /** One line explaining the idea. */
  hint: string;
  test: (r: ScreenRow) => boolean;
}

const has = (v: number | null): v is number => v != null && Number.isFinite(v);

export const IDEAS: Idea[] = [
  { id: "topScore", label: "Top overall score", hint: "Overall long-term score of 70 or more (see How scores work).", test: (r) => has(r.o) && r.o >= 70 },
  { id: "qualityValue", label: "Quality at a fair price", hint: "Quality score 70+ and Value score 50+: a strong business that isn't expensive for its sector.", test: (r) => has(r.q) && r.q >= 70 && has(r.v) && r.v >= 50 },
  { id: "uptrend", label: "In an uptrend", hint: "Price above its 50- and 200-day averages and up over the year.", test: (r) => r.trend === "up" && has(r.y1) && r.y1 > 0 },
  { id: "nearHigh", label: "Near 52-week high", hint: "Within 3% of its highest price of the past year.", test: (r) => has(r.fromHigh) && r.fromHigh >= -3 },
  { id: "beatenDown", label: "Beaten down", hint: "25% or more below its high of the past year.", test: (r) => has(r.fromHigh) && r.fromHigh <= -25 },
  { id: "bigMove", label: "Big move today", hint: "Up or down 3% or more today.", test: (r) => has(r.d1) && Math.abs(r.d1) >= 3 },
  { id: "cheap", label: "Cheap-looking", hint: "P/E under 15 (and making a profit).", test: (r) => has(r.pe) && r.pe > 0 && r.pe < 15 },
  { id: "dividend", label: "Dividend payers", hint: "Dividend yield of 3% or more.", test: (r) => has(r.dy) && r.dy >= 3 },
  { id: "growth", label: "Fast growers", hint: "Sales up 15% or more on a year ago.", test: (r) => has(r.growth) && r.growth >= 15 },
  { id: "quality", label: "Very profitable", hint: "Keeps 20 cents or more of each $1 of sales as profit.", test: (r) => has(r.margin) && r.margin >= 20 },
  { id: "steady", label: "Steadier", hint: "Beta under 0.8: tends to move less than the market.", test: (r) => has(r.beta) && r.beta < 0.8 },
  { id: "mega", label: "Biggest companies", hint: "Worth $200 billion or more.", test: (r) => has(r.cap) && r.cap >= 200_000 },
];

export interface ScreenFilter {
  kind: "all" | "stock" | "etf";
  group: string;
  text: string;
  ideas: string[];
}

export function applyScreen(rows: ScreenRow[], f: ScreenFilter): ScreenRow[] {
  const t = f.text.trim().toLowerCase();
  const tests = IDEAS.filter((i) => f.ideas.includes(i.id)).map((i) => i.test);
  return rows.filter(
    (r) =>
      (f.kind === "all" || r.k === f.kind) &&
      (!f.group || r.g === f.group) &&
      (!t || r.s.toLowerCase().startsWith(t) || r.n.toLowerCase().includes(t)) &&
      tests.every((test) => test(r)),
  );
}

export type SortKey = "s" | "price" | "d1" | "w1" | "m1" | "m3" | "y1" | "ytd" | "fromHigh" | "cap" | "pe" | "dy" | "growth" | "margin" | "beta" | "o" | "v" | "q" | "gr" | "mo";

/** Sort; empty values always go last whichever way you sort. */
export function sortScreen(rows: ScreenRow[], key: SortKey, dir: "asc" | "desc"): ScreenRow[] {
  const m = dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (key === "s") return a.s.localeCompare(b.s) * m;
    const x = a[key];
    const y = b[key];
    if (x == null && y == null) return a.s.localeCompare(b.s);
    if (x == null) return 1;
    if (y == null) return -1;
    return (x - y) * m || a.s.localeCompare(b.s);
  });
}

export function trendOf(price: number, avg50?: number, avg200?: number): ScreenRow["trend"] {
  if (!avg50 || !avg200) return null;
  const a = price > avg50;
  const b = price > avg200;
  return a && b ? "up" : !a && !b ? "down" : "mixed";
}

/** Scale a price line to whole numbers 0–100 so it's small to send; null if too short. */
export function sparkShape(values: number[] | undefined): number[] | null {
  const v = (values ?? []).filter((x) => Number.isFinite(x));
  if (v.length < 2) return null;
  const lo = Math.min(...v);
  const span = Math.max(...v) - lo;
  return v.map((x) => (span ? Math.round(((x - lo) / span) * 100) : 50));
}

/** Which extra figure a card's back shows: the one that matches the first chosen idea. */
export type CardFigure = "y1" | "w1" | "fromHigh" | "pe" | "dy" | "growth" | "margin" | "beta" | "cap" | "qv";
const IDEA_FIGURE: Record<string, CardFigure> = {
  qualityValue: "qv",
  uptrend: "y1",
  nearHigh: "fromHigh",
  beatenDown: "fromHigh",
  bigMove: "w1",
  cheap: "pe",
  dividend: "dy",
  growth: "growth",
  quality: "margin",
  steady: "beta",
  mega: "cap",
};
export function cardFigure(ideas: string[]): CardFigure {
  for (const id of ideas) if (IDEA_FIGURE[id]) return IDEA_FIGURE[id];
  return "y1";
}
