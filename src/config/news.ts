/**
 * NEWS FILTER RULES: edit freely.
 * A headline is kept if it matches at least one keyword group below, or mentions a watchlist stock.
 * Each group also decides which card the headline appears in.
 */
export type NewsCard = "macro" | "markets" | "stocks";

export const NEWS_RULES: { tag: string; card: NewsCard; weight: number; match: RegExp }[] = [
  { tag: "Rates", card: "macro", weight: 3, match: /\b(rate (cut|hike|rise|decision)s?|interest rates?|yields?|fed\b|federal reserve|fomc|powell|bank of england|boe\b|ecb\b|central bank|treasur(y|ies)|gilts?|bond market)/i },
  { tag: "Inflation", card: "macro", weight: 3, match: /\b(inflation|cpi\b|ppi\b|pce\b|consumer prices|price index)/i },
  { tag: "Economy", card: "macro", weight: 2, match: /\b(jobs report|payrolls|unemployment|jobless|gdp\b|recession|economy|economic growth|retail sales|pmi\b|consumer (sentiment|confidence))/i },
  { tag: "Trade", card: "macro", weight: 2, match: /\b(tariffs?|trade (war|deal|talks)|sanctions?|export (ban|controls?))/i },
  { tag: "Upgrade", card: "stocks", weight: 3, match: /\b(upgrades?|upgraded|raises? (price )?target|price target (raised|hike)|outperform|overweight|initiat\w+ (coverage )?(at|with) buy)/i },
  { tag: "Downgrade", card: "stocks", weight: 3, match: /\b(downgrades?|downgraded|cuts? (price )?target|price target (cut|lowered)|underperform|underweight)/i },
  { tag: "Guidance", card: "stocks", weight: 3, match: /\b(guidance|outlook|forecasts? (raised|cut|lowered)|profit warning|warns? on)/i },
  { tag: "Earnings", card: "stocks", weight: 2, match: /\b(earnings|quarterly (results|profit|revenue)|beats? (estimates|expectations)|miss(es|ed)? (estimates|expectations)|eps\b)/i },
  { tag: "M&A", card: "markets", weight: 3, match: /\b(acquires?|acquisition|merger|takeover|buyout|to buy\b.*\bfor \$|bid for|agrees? to buy)/i },
  { tag: "Regulation", card: "markets", weight: 2, match: /\b(regulat\w+|antitrust|sec\b|ftc\b|doj\b|lawsuit|probe|investigation|fined?\b|ban(s|ned)?\b)/i },
  { tag: "Markets", card: "markets", weight: 1, match: /\b(wall street|stocks? (rally|fall|slide|rise|surge|tumble)|s&p 500|nasdaq|dow jones|ftse|futures|sell-?off|oil prices?|opec|gold prices?|dollar)/i },
];

/** Clickbait and promotional headlines that are always dropped. */
export const NEWS_NOISE: RegExp[] = [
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
  resultsLookbackDays: 7,
  maxResults: 5,
  /** EPS/revenue within ±this % of the estimate counts as "in line". */
  inLinePct: 2,
  /** Cache times (seconds). */
  newsCacheSeconds: 600,
  resultsCacheSeconds: 3600,
};
