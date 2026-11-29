/**
 * Which US sector ETF each stock belongs to (used for the "top-down fit" score).
 * Stocks not listed here are looked up once from Finnhub's company profile and cached for 30 days.
 */
export const TICKER_SECTOR: Record<string, string> = {
  // Technology
  AAPL: "XLK", MSFT: "XLK", NVDA: "XLK", AVGO: "XLK", AMD: "XLK", ORCL: "XLK", CRM: "XLK", ADBE: "XLK", CSCO: "XLK",
  INTC: "XLK", MU: "XLK", QCOM: "XLK", IBM: "XLK", PLTR: "XLK", SNOW: "XLK", PANW: "XLK", NOW: "XLK", TXN: "XLK",
  AMAT: "XLK", LRCX: "XLK", KLAC: "XLK", MRVL: "XLK", ARM: "XLK", SMCI: "XLK", DELL: "XLK", HPQ: "XLK", CRWD: "XLK",
  // Communication
  GOOGL: "XLC", GOOG: "XLC", META: "XLC", NFLX: "XLC", DIS: "XLC", T: "XLC", VZ: "XLC", CMCSA: "XLC", TMUS: "XLC",
  // Consumer discretionary
  AMZN: "XLY", TSLA: "XLY", HD: "XLY", LOW: "XLY", NKE: "XLY", SBUX: "XLY", MCD: "XLY", LULU: "XLY", UBER: "XLY",
  BKNG: "XLY", TGT: "XLY", GM: "XLY", F: "XLY", ABNB: "XLY", RIVN: "XLY",
  // Financials
  "BRK.B": "XLF", JPM: "XLF", V: "XLF", MA: "XLF", BAC: "XLF", WFC: "XLF", GS: "XLF", MS: "XLF", C: "XLF", AXP: "XLF",
  BLK: "XLF", SCHW: "XLF", PYPL: "XLF", COIN: "XLF", HOOD: "XLF",
  // Industrials
  CAT: "XLI", BA: "XLI", FDX: "XLI", UPS: "XLI", GE: "XLI", HON: "XLI", RTX: "XLI", LMT: "XLI", DE: "XLI", UNP: "XLI",
  // Energy
  XOM: "XLE", CVX: "XLE", COP: "XLE", OXY: "XLE", SLB: "XLE",
  // Materials
  LIN: "XLB", FCX: "XLB", NEM: "XLB",
  // Health care
  LLY: "XLV", JNJ: "XLV", UNH: "XLV", PFE: "XLV", MRK: "XLV", ABBV: "XLV", TMO: "XLV", NVO: "XLV",
  // Staples
  WMT: "XLP", COST: "XLP", PG: "XLP", KO: "XLP", PEP: "XLP", PM: "XLP", MO: "XLP",
  // Utilities & real estate
  NEE: "XLU", DUK: "XLU", SO: "XLU", PLD: "XLRE", AMT: "XLRE", O: "XLRE",
};

/** Finnhub "industry" text → sector ETF, for stocks not in the list above. */
export const INDUSTRY_SECTOR: [RegExp, string][] = [
  [/semiconductor|software|technology|hardware|electronic|it services|internet/i, "XLK"],
  [/media|communication|telecom|entertainment/i, "XLC"],
  [/retail|automobile|auto|hotel|restaurant|leisure|textile|apparel|consumer discretionary|homebuild/i, "XLY"],
  [/bank|financial|insurance|capital markets|brokerage/i, "XLF"],
  [/machinery|aerospace|defense|airline|industrial|logistics|construction|transport|road|rail|marine/i, "XLI"],
  [/energy|oil|gas|coal/i, "XLE"],
  [/chemical|metal|mining|steel|paper|packaging|material/i, "XLB"],
  [/pharma|biotech|health|medical|life science/i, "XLV"],
  [/food|beverage|tobacco|household|personal product|consumer staples/i, "XLP"],
  [/utilit/i, "XLU"],
  [/real estate|reit/i, "XLRE"],
];
