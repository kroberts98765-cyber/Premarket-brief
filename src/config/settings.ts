/**
 * ALL TUNABLE NUMBERS LIVE HERE.
 * Change a value, commit, and Vercel redeploys with the new behaviour.
 */
export const SETTINGS = {
  /** How long (seconds) the server reuses a response before asking the provider again. Protects free-tier limits. */
  cacheSeconds: {
    finnhub: 300, // 60 calls/min limit: generous
    fmp: 3600, // 250 calls/DAY limit shared with the morning load (120): ask at most once an hour
    fred: 3600, // daily data, no need to ask often
    calendar: 3 * 3600, // economic + earnings calendars change rarely
  },

  /** Give up on a provider call after this many milliseconds. */
  timeoutMs: 6000,
  /**
   * FRED's "release dates" list is large and FRED often takes longer than 6 seconds to send it, so it gets
   * more time. Once it arrives it's reused for 3 hours, so only the first load of the day waits for it.
   */
  slowTimeoutMs: 20000,

  /** Repeat Refresh taps within this many seconds get the briefing that was just built. */
  briefingReuseSeconds: 30,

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

  /**
   * STOCK SHORTLIST SCORING
   * Each factor scores 0–1, is multiplied by its weight, and the total is scaled to 0–100.
   * Factors with no data (e.g. no volume available) are left out rather than counted as zero.
   */
  scoring: {
    today: { move: 25, volume: 15, catalyst: 25, topDown: 15, range: 10, events: 10 },
    week: { move: 10, volume: 15, catalyst: 20, topDown: 25, range: 15, events: 15 },
    /** Points added for stocks on your watchlist (after scaling). */
    watchlistBoost: 10,
    /** A move this big (%) scores full marks for "move". */
    movePctFull: 4,
    /** Volume at this multiple of average scores full marks for "volume". */
    volumeRatioFull: 2,
    /** Within this % of the 52-week high/low = full marks; beyond farRangePct = zero. */
    nearRangePct: 3,
    farRangePct: 10,
    /** A move of at least this % counts towards a bullish/bearish bias. */
    biasMovePct: 1,
    /** Stocks scoring below this aren't shown. */
    minScore: 25,
    maxPerList: 10,
    /** Sectors that react most to rates/inflation news (for the "events" factor). */
    rateSensitiveSectors: ["XLF", "XLRE", "XLU", "XLK"],
    /**
     * How many stocks to scan: with FMP batch quotes (1 call total), or with Finnhub (2 calls per stock).
     * Finnhub allows 60 calls/min; the rest of the briefing uses ~22, so 16 stocks (~32 calls) keeps a
     * cold first refresh under the limit. 52-week data is cached for a day, so later refreshes use far fewer.
     */
    universeMaxFmp: 60,
    universeMaxFinnhub: 16,
    /** Watchlist limits. Company news is fetched for the first `companyNewsMax` watchlist stocks. */
    watchlistMax: 15,
    companyNewsMax: 8,
  },

  /**
   * STAGE 2: BACKGROUND LOADING OF ALL TICKERS (Setup & status → Market data).
   * The loader works in small batches, about one a minute, so it never breaks the free limits.
   */
  ingest: {
    /** Finnhub calls one batch may use. Free limit is 60/min; the rest leaves room for the briefing. */
    finnhubCallsPerBatch: 40,
    /** Minimum seconds between batches (Finnhub's limit is per minute). */
    secondsBetweenBatches: 60,
    /**
     * FMP calls the loader may use per day (for price history). The free limit is 250/day and the
     * daily briefing also uses FMP, so the loader keeps well under it. Counter resets at midnight UTC.
     */
    fmpCallsPerDay: 120,
    /** A ticker's price is reloaded when it is older than this many hours (or after Refresh). */
    quoteMaxAgeHours: 20,
    /** Key ratios and price history change slowly: reloaded after this many days. */
    fundamentalsMaxAgeDays: 7,
    historyMaxAgeDays: 7,
    /** How many tickers are fetched at the same time inside a batch. */
    concurrency: 4,
    /** Stop starting new tickers after this many seconds (Vercel's free plan stops a request at 60 s). */
    batchTimeBudgetSeconds: 40,
    /** Most price-history catch-ups per batch (FMP only, from leftover daily allowance). */
    backfillPerBatch: 8,
  },
} as const;

export type SectorGroup = "cyclical" | "defensive";
