/**
 * ALL TUNABLE NUMBERS LIVE HERE.
 * Change a value, commit, and Vercel redeploys with the new behaviour.
 */
export const SETTINGS = {
  /** How long (seconds) the server reuses a response before asking the provider again. Protects free-tier limits. */
  cacheSeconds: {
    finnhub: 300, // 60 calls/min limit: generous
    fmp: 900, // 250 calls/DAY limit: be careful
    fred: 3600, // daily data, no need to ask often
    calendar: 3 * 3600, // economic + earnings calendars change rarely
  },

  /** Give up on a provider call after this many milliseconds. */
  timeoutMs: 8000,

  /** Thresholds used to write the Macro headline. */
  macro: {
    yieldMoveBp: 3, // 10-year yield move (basis points) that counts as "rising"/"falling"
    dollarMovePct: 0.3, // dollar move (%) that counts as "strong"/"weak"
    vixElevated: 20, // VIX at/above this = elevated caution
    vixHigh: 25, // VIX at/above this = nervous market
    vixCalm: 15, // VIX below this = calm
    vixMovePts: 1, // VIX change (points) that counts as rising/falling fear
    oilMovePct: 1.5,
    goldMovePct: 1,
    gbpMovePct: 0.4,
  },

  /** Thresholds used to write the Markets & Sectors headline. */
  markets: {
    flatPct: 0.15, // index moves smaller than this are "flat"
    divergencePct: 0.5, // gap between two indices worth mentioning
  },

  /** US sector ETFs used for sector performance (Finnhub free quotes). */
  sectors: [
    { symbol: "XLK", name: "Technology", group: "cyclical" },
    { symbol: "XLC", name: "Communication", group: "cyclical" },
    { symbol: "XLY", name: "Consumer Discretionary", group: "cyclical" },
    { symbol: "XLF", name: "Financials", group: "cyclical" },
    { symbol: "XLI", name: "Industrials", group: "cyclical" },
    { symbol: "XLE", name: "Energy", group: "cyclical" },
    { symbol: "XLB", name: "Materials", group: "cyclical" },
    { symbol: "XLV", name: "Health Care", group: "defensive" },
    { symbol: "XLP", name: "Consumer Staples", group: "defensive" },
    { symbol: "XLU", name: "Utilities", group: "defensive" },
    { symbol: "XLRE", name: "Real Estate", group: "defensive" },
  ] as const,

  // Stage 5 will add the stock scoring weights here.
} as const;

export type SectorGroup = "cyclical" | "defensive";
