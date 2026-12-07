/**
 * FEATURE FLAGS: the one place that decides which plan gets which feature.
 *
 * Today the app is private and you (the only user) are on "pro", so everything listed for "pro" is on.
 * Later, to decide what's Free vs Pro, edit the lists below. Nothing else in the code needs to change:
 * pages and APIs ask `hasFeature(plan, "featureName")`.
 */
export type Plan = "free" | "pro";

export const PLANS: Record<Plan, { label: string; description: string }> = {
  free: { label: "Free", description: "Core daily briefing and top-down view." },
  pro: { label: "Pro", description: "Everything, including deep scores, journal and alerts." },
};

export const FEATURES = {
  /** Today page: the 20-minute daily briefing. */
  dailyBriefing: ["free", "pro"],
  /** Home page: macro regime → sectors/regions → screened names. */
  topDownHome: ["free", "pro"],
  /** Event risk radar week strip and full calendar. */
  eventRadar: ["free", "pro"],
  /** Glossary and tappable terms. */
  glossary: ["free", "pro"],
  /** "How scores work" page. */
  scoringGuide: ["free", "pro"],
  /** Screener table of stocks and ETFs. */
  screener: ["free", "pro"],
  /** Stock / ETF detail pages. */
  stockDetail: ["free", "pro"],
  /** Full score breakdowns (Value, Quality, Growth, Momentum, risk, composite). */
  scoreBreakdown: ["pro"],
  /** 1-2 year shortlist of screened candidates by sector. */
  shortlist: ["pro"],
  /** "Why did this move?" possible-drivers explanations. */
  whyDidThisMove: ["pro"],
  /** Thesis journal with threshold checks. */
  thesisJournal: ["pro"],
  /** Watchlist (stored per user). */
  watchlist: ["free", "pro"],
  /** Personal style setting and noise filter. */
  personalStyle: ["pro"],
  /** Long-term ETFs & indices section. */
  etfsAndIndices: ["free", "pro"],
  /**
   * AI-written summaries. NOT BUILT YET (needs a paid AI API). Leave empty until then.
   * When added, the code goes in src/lib/ai/ (see README "Adding AI summaries later").
   */
  aiSummaries: [],
} as const satisfies Record<string, readonly Plan[]>;

export type Feature = keyof typeof FEATURES;

export function hasFeature(plan: Plan, feature: Feature): boolean {
  return (FEATURES[feature] as readonly Plan[]).includes(plan);
}

/** All features a plan can use (handy for a future "compare plans" page). */
export function featuresFor(plan: Plan): Feature[] {
  return (Object.keys(FEATURES) as Feature[]).filter((f) => hasFeature(plan, f));
}

/** Plain-English names for the Settings page. */
export const FEATURE_LABELS: Record<Feature, string> = {
  dailyBriefing: "Daily briefing",
  topDownHome: "Top-down markets view",
  eventRadar: "Event radar & calendar",
  glossary: "Glossary",
  scoringGuide: "How scores work",
  screener: "Screener",
  stockDetail: "Stock & ETF detail pages",
  scoreBreakdown: "Full score breakdowns",
  shortlist: "1-2 year shortlist",
  whyDidThisMove: "Why did this move?",
  thesisJournal: "Thesis journal",
  watchlist: "Watchlist",
  personalStyle: "Personal style & noise filter",
  etfsAndIndices: "ETFs & indices",
  aiSummaries: "AI summaries",
};
