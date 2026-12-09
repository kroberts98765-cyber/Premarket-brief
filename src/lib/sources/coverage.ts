/**
 * "What do my free keys actually cover?"
 * Makes one small test request per data type to each provider (about 30 calls in total, well inside
 * free limits) and reports which app features each result unlocks. Runs on Vercel, where the keys live.
 */

export type ProbeStatus = "ok" | "not_on_plan" | "no_data" | "no_key" | "error";

export interface ProbeResult {
  id: string;
  provider: "Finnhub" | "FMP" | "FRED";
  label: string;
  status: ProbeStatus;
  detail?: string;
}

export interface NeedResult {
  need: string;
  /** Which features use this data. */
  usedFor: string;
  covered: boolean;
  /** e.g. "FMP" or "Finnhub + FMP" */
  by: string[];
  /** Plain-English consequence when missing. */
  ifMissing: string;
}

export interface CoverageReport {
  checkedAt: string;
  probes: ProbeResult[];
  needs: NeedResult[];
  keys: { finnhub: boolean; fmp: boolean; fred: boolean };
}

interface ProbeDef {
  id: string;
  provider: ProbeResult["provider"];
  label: string;
  url: (key: string) => string;
  /** True when the reply contains real data. */
  ok: (body: unknown) => boolean;
}

const enc = encodeURIComponent;
const FH = (path: string, key: string) => `https://finnhub.io/api/v1${path}${path.includes("?") ? "&" : "?"}token=${enc(key)}`;
const FMP = (path: string, key: string) => `https://financialmodelingprep.com/stable${path}${path.includes("?") ? "&" : "?"}apikey=${enc(key)}`;
const obj = (b: unknown) => (b && typeof b === "object" ? (b as Record<string, unknown>) : {});
const arr = (b: unknown) => (Array.isArray(b) ? b : []);
const positive = (v: unknown) => typeof v === "number" && v > 0;

const nowS = () => Math.floor(Date.now() / 1000);
const day = (offsetDays: number) => new Date((nowS() - offsetDays * 86400) * 1000).toISOString().slice(0, 10);

export const PROBES: ProbeDef[] = [
  // ---- Finnhub ----
  { id: "fh-quote-us", provider: "Finnhub", label: "US stock price (AAPL)", url: (k) => FH("/quote?symbol=AAPL", k), ok: (b) => positive(obj(b).c) },
  { id: "fh-quote-etf", provider: "Finnhub", label: "US ETF price (SPY)", url: (k) => FH("/quote?symbol=SPY", k), ok: (b) => positive(obj(b).c) },
  { id: "fh-quote-uk", provider: "Finnhub", label: "UK stock price (VOD.L)", url: (k) => FH("/quote?symbol=VOD.L", k), ok: (b) => positive(obj(b).c) },
  { id: "fh-profile-us", provider: "Finnhub", label: "Company profile & market cap (AAPL)", url: (k) => FH("/stock/profile2?symbol=AAPL", k), ok: (b) => !!obj(b).name },
  { id: "fh-profile-uk", provider: "Finnhub", label: "Company profile (VOD.L)", url: (k) => FH("/stock/profile2?symbol=VOD.L", k), ok: (b) => !!obj(b).name },
  { id: "fh-metric-us", provider: "Finnhub", label: "Key ratios & returns (AAPL)", url: (k) => FH("/stock/metric?symbol=AAPL&metric=all", k), ok: (b) => positive(obj(obj(b).metric)["52WeekHigh"]) },
  { id: "fh-metric-uk", provider: "Finnhub", label: "Key ratios & returns (VOD.L)", url: (k) => FH("/stock/metric?symbol=VOD.L&metric=all", k), ok: (b) => positive(obj(obj(b).metric)["52WeekHigh"]) },
  { id: "fh-financials", provider: "Finnhub", label: "Reported financial statements (AAPL)", url: (k) => FH("/stock/financials-reported?symbol=AAPL&freq=annual", k), ok: (b) => arr(obj(b).data).length > 0 },
  {
    id: "fh-candle",
    provider: "Finnhub",
    label: "Daily price history (AAPL)",
    url: (k) => FH(`/stock/candle?symbol=AAPL&resolution=D&from=${nowS() - 40 * 86400}&to=${nowS()}`, k),
    ok: (b) => obj(b).s === "ok",
  },
  { id: "fh-etf-holdings", provider: "Finnhub", label: "ETF holdings (SPY)", url: (k) => FH("/etf/holdings?symbol=SPY", k), ok: (b) => arr(obj(b).holdings).length > 0 },
  { id: "fh-etf-profile", provider: "Finnhub", label: "ETF fees & profile (SPY)", url: (k) => FH("/etf/profile?symbol=SPY", k), ok: (b) => Object.keys(obj(obj(b).profile)).length > 0 },
  { id: "fh-recs", provider: "Finnhub", label: "Analyst recommendation trends (AAPL)", url: (k) => FH("/stock/recommendation?symbol=AAPL", k), ok: (b) => arr(b).length > 0 },
  { id: "fh-news", provider: "Finnhub", label: "Company news (AAPL)", url: (k) => FH(`/company-news?symbol=AAPL&from=${day(7)}&to=${day(0)}`, k), ok: (b) => arr(b).length > 0 },
  // ---- FMP ----
  { id: "fmp-quote-us", provider: "FMP", label: "US stock price (AAPL)", url: (k) => FMP("/quote?symbol=AAPL", k), ok: (b) => positive(obj(arr(b)[0]).price) },
  { id: "fmp-quote-uk", provider: "FMP", label: "UK stock price (VOD.L)", url: (k) => FMP("/quote?symbol=VOD.L", k), ok: (b) => positive(obj(arr(b)[0]).price) },
  { id: "fmp-quote-index", provider: "FMP", label: "Index level (^FTSE)", url: (k) => FMP("/quote?symbol=%5EFTSE", k), ok: (b) => positive(obj(arr(b)[0]).price) },
  { id: "fmp-profile-us", provider: "FMP", label: "Company profile & market cap (AAPL)", url: (k) => FMP("/profile?symbol=AAPL", k), ok: (b) => positive(obj(arr(b)[0]).marketCap) },
  { id: "fmp-profile-uk", provider: "FMP", label: "Company profile (VOD.L)", url: (k) => FMP("/profile?symbol=VOD.L", k), ok: (b) => positive(obj(arr(b)[0]).marketCap) },
  { id: "fmp-ratios", provider: "FMP", label: "Financial ratios TTM (AAPL)", url: (k) => FMP("/ratios-ttm?symbol=AAPL", k), ok: (b) => arr(b).length > 0 },
  { id: "fmp-metrics", provider: "FMP", label: "Key metrics TTM (AAPL)", url: (k) => FMP("/key-metrics-ttm?symbol=AAPL", k), ok: (b) => arr(b).length > 0 },
  { id: "fmp-income", provider: "FMP", label: "Income statements, 5 years (AAPL)", url: (k) => FMP("/income-statement?symbol=AAPL&limit=5", k), ok: (b) => arr(b).length > 0 },
  { id: "fmp-income-uk", provider: "FMP", label: "Income statements (VOD.L)", url: (k) => FMP("/income-statement?symbol=VOD.L&limit=5", k), ok: (b) => arr(b).length > 0 },
  { id: "fmp-balance", provider: "FMP", label: "Balance sheets (AAPL)", url: (k) => FMP("/balance-sheet-statement?symbol=AAPL&limit=5", k), ok: (b) => arr(b).length > 0 },
  { id: "fmp-history", provider: "FMP", label: "Daily price history (AAPL)", url: (k) => FMP("/historical-price-eod/light?symbol=AAPL", k), ok: (b) => arr(b).length > 20 },
  { id: "fmp-history-etf", provider: "FMP", label: "Daily price history, ETF (SPY)", url: (k) => FMP("/historical-price-eod/light?symbol=SPY", k), ok: (b) => arr(b).length > 20 },
  { id: "fmp-history-sector", provider: "FMP", label: "Daily price history, sector ETF (XLK)", url: (k) => FMP("/historical-price-eod/light?symbol=XLK", k), ok: (b) => arr(b).length > 20 },
  { id: "fmp-history-index", provider: "FMP", label: "Daily price history, index (^GSPC)", url: (k) => FMP("/historical-price-eod/light?symbol=%5EGSPC", k), ok: (b) => arr(b).length > 20 },
  { id: "fmp-history-uk", provider: "FMP", label: "Daily price history (VOD.L)", url: (k) => FMP("/historical-price-eod/light?symbol=VOD.L", k), ok: (b) => arr(b).length > 20 },
  { id: "fmp-etf-holdings", provider: "FMP", label: "ETF holdings (SPY)", url: (k) => FMP("/etf/holdings?symbol=SPY", k), ok: (b) => arr(b).length > 0 },
  { id: "fmp-etf-info", provider: "FMP", label: "ETF fees & info (SPY)", url: (k) => FMP("/etf/info?symbol=SPY", k), ok: (b) => arr(b).length > 0 },
  { id: "fmp-batch", provider: "FMP", label: "Batch quotes (many tickers in one call)", url: (k) => FMP("/batch-quote?symbols=AAPL,MSFT", k), ok: (b) => arr(b).length > 0 },
  // ---- FRED ----
  {
    id: "fred-series",
    provider: "FRED",
    label: "Economic series (10-year yield)",
    url: (k) => `https://api.stlouisfed.org/fred/series/observations?series_id=DGS10&api_key=${enc(k)}&file_type=json&sort_order=desc&limit=5`,
    ok: (b) => arr(obj(b).observations).length > 0,
  },
];

/** What the app needs, and which probes can supply it (any one is enough). */
export const NEEDS: { need: string; usedFor: string; probes: string[]; ifMissing: string }[] = [
  { need: "US stock & ETF prices", usedFor: "Everything", probes: ["fh-quote-us", "fmp-quote-us"], ifMissing: "No US prices: the app can't work for US names." },
  { need: "UK stock prices", usedFor: "FTSE names in screener, detail pages", probes: ["fh-quote-uk", "fmp-quote-uk"], ifMissing: "UK stocks will show 'no data'; only UK indices/ETFs via US-listed stand-ins." },
  { need: "Index levels (FTSE, DAX, Nikkei…)", usedFor: "Home, Today, ETFs & Indices", probes: ["fmp-quote-index"], ifMissing: "Indices fall back to US-listed ETF stand-ins (already built)." },
  { need: "Company profiles & market cap (US)", usedFor: "Ranking largest first, risk level (size)", probes: ["fh-profile-us", "fmp-profile-us"], ifMissing: "Can't rank by size or score company size." },
  { need: "Company profiles & market cap (UK)", usedFor: "Same, for UK names", probes: ["fh-profile-uk", "fmp-profile-uk"], ifMissing: "UK names unranked and missing size in risk level." },
  { need: "Key ratios: P/E, margins, debt, ROE (US)", usedFor: "Value & Quality scores, risk level, thesis checks", probes: ["fh-metric-us", "fmp-ratios", "fmp-metrics"], ifMissing: "Value/Quality scores unavailable for US names." },
  { need: "Key ratios (UK)", usedFor: "Scores for UK names", probes: ["fh-metric-uk", "fmp-income-uk"], ifMissing: "UK names can't be scored on fundamentals." },
  { need: "Multi-year financial statements (growth)", usedFor: "Growth score, earnings stability", probes: ["fmp-income", "fh-financials"], ifMissing: "Growth uses only the ratios snapshot (less reliable)." },
  { need: "Daily price history (US)", usedFor: "Momentum, volatility, drawdown, charts", probes: ["fh-candle", "fmp-history"], ifMissing: "Momentum/volatility estimated from 52-week data and period returns instead." },
  { need: "Daily price history (ETFs & indices)", usedFor: "1M column on the sector heatmap, Markets chart, ETF charts", probes: ["fmp-history-etf", "fmp-history-sector", "fmp-history-index"], ifMissing: "The app builds this history itself from each day's saved price, so 1M fills in after about a month." },
  { need: "Daily price history (UK)", usedFor: "Momentum and risk for UK names", probes: ["fmp-history-uk"], ifMissing: "UK momentum/risk limited." },
  { need: "ETF holdings", usedFor: "ETF detail: top 10 holdings, sector split, concentration risk", probes: ["fh-etf-holdings", "fmp-etf-holdings"], ifMissing: "ETF pages show price/trend only, no holdings." },
  { need: "ETF fees", usedFor: "ETF detail and ETF risk level", probes: ["fh-etf-profile", "fmp-etf-info"], ifMissing: "Fees shown from a small built-in list for the top ETFs only." },
  { need: "Many prices in one call", usedFor: "Faster, cheaper ingestion", probes: ["fmp-batch"], ifMissing: "Ingestion fetches one ticker at a time (slower, still works)." },
  { need: "Company news", usedFor: "Why did this move?, news", probes: ["fh-news"], ifMissing: "No company headlines." },
  { need: "Economic data", usedFor: "Macro panel, yields", probes: ["fred-series"], ifMissing: "Macro falls back to FMP/Finnhub where possible." },
];

/** Classify a provider reply. Providers signal "not on your plan" in different ways. */
export function classify(status: number, body: unknown, ok: (b: unknown) => boolean): { status: ProbeStatus; detail?: string } {
  const o = obj(body);
  const msg = typeof body === "string" ? body.trim() : String(o.error ?? o["Error Message"] ?? o.message ?? "");
  const said = msg ? ` (“${msg.replace(/apikey=\S+/gi, "apikey=…").slice(0, 160)}”)` : "";
  if (/limit reach|too many|exceeded/i.test(msg)) return { status: "error", detail: `daily limit reached${said}` };
  if (status === 401 || /invalid api key/i.test(msg)) return { status: "error", detail: `key rejected${said}` };
  if (status === 402 || status === 403) return { status: "not_on_plan", detail: `not available with this key${said}` };
  if (status === 429) return { status: "error", detail: `too many requests, or today's limit reached${said}` };
  if (status >= 400) return { status: "error", detail: `error ${status}${said}` };
  if (/access|premium|subscription|upgrade|plan|limit/i.test(msg)) return { status: "not_on_plan", detail: `not available with this key${said}` };
  if (typeof body === "string") return { status: "error", detail: `unexpected reply${said}` };
  if (msg && !ok(body)) return { status: "error", detail: `provider said${said}` };
  return ok(body) ? { status: "ok" } : { status: "no_data", detail: "replied, but with no data for this symbol" };
}

async function runProbe(p: ProbeDef, key: string | undefined): Promise<ProbeResult> {
  const base = { id: p.id, provider: p.provider, label: p.label };
  if (!key) return { ...base, status: "no_key", detail: "no key added" };
  try {
    const res = await fetch(p.url(key), { cache: "no-store", signal: AbortSignal.timeout(8000) });
    const text = await res.text();
    let body: unknown = text;
    try {
      body = JSON.parse(text);
    } catch {
      /* some errors are plain text */
    }
    return { ...base, ...classify(res.status, body, p.ok) };
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    return { ...base, status: "error", detail: name === "TimeoutError" ? "timed out" : "couldn't connect" };
  }
}

export function summariseNeeds(probes: ProbeResult[]): NeedResult[] {
  return NEEDS.map((n) => {
    const by = [...new Set(probes.filter((p) => n.probes.includes(p.id) && p.status === "ok").map((p) => p.provider))];
    return { need: n.need, usedFor: n.usedFor, covered: by.length > 0, by, ifMissing: n.ifMissing };
  });
}

export async function runCoverage(keys: { finnhub?: string; fmp?: string; fred?: string }): Promise<CoverageReport> {
  const keyFor = (p: ProbeDef) => (p.provider === "Finnhub" ? keys.finnhub : p.provider === "FMP" ? keys.fmp : keys.fred);
  const probes: ProbeResult[] = [];
  // A few at a time, to be gentle on per-minute limits.
  for (let i = 0; i < PROBES.length; i += 5) {
    probes.push(...(await Promise.all(PROBES.slice(i, i + 5).map((p) => runProbe(p, keyFor(p))))));
  }
  return {
    checkedAt: new Date().toISOString(),
    probes,
    needs: summariseNeeds(probes),
    keys: { finnhub: !!keys.finnhub, fmp: !!keys.fmp, fred: !!keys.fred },
  };
}
