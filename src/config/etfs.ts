/**
 * ETFs & INDICES SECTION: edit freely.
 * Indices come from FMP (real index levels, delayed). If FMP doesn't have one, the `proxy`
 * ETF is used instead (from Finnhub) and labelled as a stand-in.
 * ETFs are US-listed and come from Finnhub.
 */

export interface EtfDef {
  symbol: string;
  name: string;
  /** For indices: a US-listed ETF that tracks it, used if the index itself isn't available. */
  proxy?: string;
}

export const ETF_GROUPS: { id: string; title: string; kind: "index" | "etf"; items: EtfDef[] }[] = [
  {
    id: "indices",
    title: "Global indices",
    kind: "index",
    items: [
      { symbol: "^GSPC", name: "S&P 500", proxy: "SPY" },
      { symbol: "^IXIC", name: "Nasdaq Composite", proxy: "QQQ" },
      { symbol: "^DJI", name: "Dow Jones", proxy: "DIA" },
      { symbol: "^RUT", name: "Russell 2000", proxy: "IWM" },
      { symbol: "^FTSE", name: "FTSE 100", proxy: "EWU" },
      { symbol: "^FTMC", name: "FTSE 250" },
      { symbol: "^GDAXI", name: "DAX (Germany)", proxy: "EWG" },
      { symbol: "^STOXX50E", name: "Euro Stoxx 50", proxy: "FEZ" },
      { symbol: "^N225", name: "Nikkei 225 (Japan)", proxy: "EWJ" },
      { symbol: "^HSI", name: "Hang Seng (Hong Kong)", proxy: "EWH" },
    ],
  },
  {
    id: "core",
    title: "Core US ETFs",
    kind: "etf",
    items: [
      { symbol: "SPY", name: "S&P 500" },
      { symbol: "QQQ", name: "Nasdaq 100" },
      { symbol: "IWM", name: "Russell 2000 (small caps)" },
      { symbol: "DIA", name: "Dow Jones" },
    ],
  },
  {
    id: "assets",
    title: "Bonds, commodities & regions",
    kind: "etf",
    items: [
      { symbol: "TLT", name: "US long-term Treasuries" },
      { symbol: "GLD", name: "Gold" },
      { symbol: "USO", name: "Oil" },
      { symbol: "EEM", name: "Emerging markets" },
      { symbol: "VGK", name: "Europe" },
      { symbol: "EWU", name: "United Kingdom" },
      { symbol: "EWJ", name: "Japan" },
      { symbol: "FXI", name: "China large caps" },
    ],
  },
  {
    id: "sectors",
    title: "US sector ETFs",
    kind: "etf",
    items: [
      { symbol: "XLK", name: "Technology" },
      { symbol: "XLC", name: "Communication" },
      { symbol: "XLY", name: "Consumer Discretionary" },
      { symbol: "XLF", name: "Financials" },
      { symbol: "XLI", name: "Industrials" },
      { symbol: "XLE", name: "Energy" },
      { symbol: "XLB", name: "Materials" },
      { symbol: "XLV", name: "Health Care" },
      { symbol: "XLP", name: "Consumer Staples" },
      { symbol: "XLU", name: "Utilities" },
      { symbol: "XLRE", name: "Real Estate" },
    ],
  },
];

export const ETF_SETTINGS = {
  /** Max tickers in "My ETFs". */
  myEtfsMax: 15,
  /** Within this % of the 52-week high/low counts as "near" it. */
  nearRangePct: 3,
  /** How many long-term (Finnhub "basic financials") requests to run at once. */
  metricsConcurrency: 4,
};

/** Sample rows for when no keys are set (clearly marked as sample in the app). */
export const SAMPLE_ETFS = {
  "^GSPC": { price: 5480, changePct: 0.1, yearHigh: 5600, yearLow: 4600, avg50: 5400, avg200: 5200 },
  "^FTSE": { price: 8210, changePct: 0.2, yearHigh: 8450, yearLow: 7400, avg50: 8150, avg200: 7950 },
  "^N225": { price: 38000, changePct: -0.6, yearHigh: 42000, yearLow: 31000, avg50: 38900, avg200: 38500 },
  SPY: { price: 546, changePct: 0.1, yearHigh: 558, yearLow: 460, ret13w: 4.1, ret26w: 9.8, ret52w: 21.5, ytd: 14.2 },
  TLT: { price: 91, changePct: -0.4, yearHigh: 101, yearLow: 86, ret13w: -2.5, ret26w: -4.1, ret52w: -7.9, ytd: -6.3 },
  GLD: { price: 222, changePct: 0.4, yearHigh: 225, yearLow: 170, ret13w: 6.2, ret26w: 15.1, ret52w: 28.4, ytd: 19.0 },
} as Record<string, { price: number; changePct: number; yearHigh: number; yearLow: number; avg50?: number; avg200?: number; ret13w?: number; ret26w?: number; ret52w?: number; ytd?: number }>;
