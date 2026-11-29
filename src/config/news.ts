/**
 * NEWS FILTER RULES: edit freely.
 * A headline is kept if it matches at least one keyword group below, or mentions a watchlist stock.
 * Each group also decides which card the headline appears in.
 */
export type NewsCard = "macro" | "markets" | "stocks";

export const NEWS_RULES: { tag: string; card: NewsCard; weight: number; match: RegExp }[] = [
  { tag: "Rates", card: "macro", weight: 3, match: /\b(rate (cut|hike|rise|decision)s?|interest rates?|(treasury|bond|gilt|10-year|2-year|two-year|30-year|us) yields?|yields? (rise|rises|fall|falls|jump|jumps|surge|surges|climb|climbs|slide|slides|drop|drops)|fed\b|federal reserve|fomc|powell|bank of england|boe\b|ecb\b|central bank|treasur(y|ies)|gilts?|bond market)/i },
  { tag: "Inflation", card: "macro", weight: 3, match: /\b(inflation|cpi\b|ppi\b|pce\b|consumer prices|price index)/i },
  { tag: "Economy", card: "macro", weight: 2, match: /\b(jobs report|payrolls|unemployment|jobless|gdp\b|recession|economy|economic growth|retail sales|pmi\b|consumer (sentiment|confidence))/i },
  { tag: "Trade", card: "macro", weight: 2, match: /\b(tariffs?|trade (war|deal|talks)|sanctions?|export (ban|controls?))/i },
  // Analyst actions: only real rating / target changes (not "Apple to outperform the market").
  { tag: "Upgrade", card: "stocks", weight: 3, match: /\b(upgrades?\b|upgraded|raised to (buy|outperform|overweight)|raises? (its |their )?price target|price target (raised|hiked|lifted)|initiat\w+ (coverage )?(at|with) (a )?buy)/i },
  { tag: "Downgrade", card: "stocks", weight: 3, match: /\b(downgrades?\b|downgraded|cut to (sell|underperform|underweight|neutral|hold)|cuts? (its |their )?price target|price target (cut|lowered|slashed))/i },
  // Company guidance: the company changing its own forecast (not a generic "market outlook").
  { tag: "Guidance", card: "stocks", weight: 3, match: /\b(guidance|(raises?|lifts?|boosts?|cuts?|lowers?|slashes|reaffirms?|maintains?) (its |full-year |annual |fy |quarterly )*(outlook|forecasts?)|profit warning|warns? on (profit|sales|revenue|earnings))/i },
  { tag: "Earnings", card: "stocks", weight: 2, match: /\b(earnings|quarterly (results|profit|revenue)|beats? (estimates|expectations)|miss(es|ed)? (estimates|expectations)|eps\b)/i },
  { tag: "M&A", card: "markets", weight: 3, match: /\b(acquires?|acquisition|merger|takeover|buyout|to buy\b.*\bfor \$|bid for|agrees? to buy)/i },
  { tag: "Regulation", card: "markets", weight: 2, match: /\b(regulat\w+|antitrust|sec\b|ftc\b|doj\b|lawsuit|probe|investigation|fined?\b|ban(s|ned)?\b)/i },
  { tag: "Markets", card: "markets", weight: 1, match: /\b(wall street|stocks? (rally|fall|slide|rise|surge|tumble)|s&p 500|nasdaq|dow jones|ftse|futures|sell-?off|oil prices?|opec|gold prices?|dollar)/i },
];

/** Clickbait and promotional headlines that are always dropped. */
export const NEWS_NOISE: RegExp[] = [
  // Opinion / teaser headlines (common in syndicated "investing ideas" pieces)
  /\b(just (exposed|revealed|sent|gave|flashed|issued)|knock-?out punch|here'?s why|here'?s what|you (won'?t|need to)|history (says|suggests)|wall street (feared|is missing|doesn'?t)|billionaire|warren buffett|cathie wood|(is|could|will|should) (this|it|now|you)\b.*\?$|\b(buy|sell|hold)\?$|forever stocks?|no-brainer|screaming buy|magnificent seven stocks? to|\bai stocks? to)\b/i,
  /\?\s*$/, // headlines ending in a question are almost always opinion/teasers
  /\b(top \d+|\d+ (best|top) stocks|best stocks to buy|stocks? to buy (now|today)|should you buy|is it time to buy|millionaire|retire (early|rich)|dividend stocks? to|motley fool|zacks rank|buy the dip\?|could make you rich)/i,
  /\b(sponsored|press release:|webinar)\b/i,
];

export const NEWS = {
  /** Maximum items shown per card. */
  maxPerSection: 5,
  /** Ignore headlines older than this. 48h covers weekends for a Monday-morning check. */
  maxAgeHours: 48,
  /** Extra score for a headline about a watchlist stock. */
  watchlistBonus: 4,
  /** Recent earnings results: look back this many days, and show at most this many. */
  resultsLookbackDays: 14,
  maxResults: 5,
  /** EPS/revenue within ±this % of the estimate counts as "in line". */
  inLinePct: 2,
  /** Cache times (seconds). */
  newsCacheSeconds: 600,
  resultsCacheSeconds: 3600,
};

/**
 * Company names used to check that a "company news" story is really about that company
 * (the headline must mention the ticker or one of these names). Add names for your watchlist here.
 */
export const COMPANY_NAMES: Record<string, string[]> = {
  AAPL: ["Apple"], MSFT: ["Microsoft"], NVDA: ["Nvidia"], AMZN: ["Amazon"], GOOGL: ["Alphabet", "Google"], GOOG: ["Alphabet", "Google"],
  META: ["Meta", "Facebook", "Instagram"], TSLA: ["Tesla", "Musk"], AVGO: ["Broadcom"], AMD: ["AMD", "Advanced Micro"],
  NFLX: ["Netflix"], ORCL: ["Oracle"], CRM: ["Salesforce"], ADBE: ["Adobe"], INTC: ["Intel"], MU: ["Micron"], QCOM: ["Qualcomm"],
  JPM: ["JPMorgan", "JP Morgan"], BAC: ["Bank of America"], GS: ["Goldman"], MS: ["Morgan Stanley"], WFC: ["Wells Fargo"],
  V: ["Visa"], MA: ["Mastercard"], WMT: ["Walmart"], COST: ["Costco"], HD: ["Home Depot"], LOW: ["Lowe's", "Lowes"], TGT: ["Target"],
  DIS: ["Disney"], NKE: ["Nike"], SBUX: ["Starbucks"], MCD: ["McDonald"], KO: ["Coca-Cola", "Coke"], PEP: ["PepsiCo", "Pepsi"],
  LLY: ["Eli Lilly", "Lilly"], JNJ: ["Johnson & Johnson", "J&J"], UNH: ["UnitedHealth"], PFE: ["Pfizer"], XOM: ["Exxon"], CVX: ["Chevron"],
  BA: ["Boeing"], CAT: ["Caterpillar"], FDX: ["FedEx"], IBM: ["IBM"], CSCO: ["Cisco"], PLTR: ["Palantir"], UBER: ["Uber"],
  SNOW: ["Snowflake"], PANW: ["Palo Alto"], LULU: ["Lululemon"], "BRK.B": ["Berkshire"], PG: ["Procter", "P&G"],
};
