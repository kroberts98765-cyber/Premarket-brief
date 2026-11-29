/**
 * CALENDAR SETTINGS: edit freely.
 * Central bank dates are published a year ahead; add next year's when they're announced.
 *   Fed:  federalreserve.gov/monetarypolicy/fomccalendars.htm   (decision 19:00 UK; 18:00 when US/UK clocks differ)
 *   BoE:  bankofengland.co.uk/monetary-policy/upcoming-mpc-dates (decision 12:00 UK)
 */

/** Fed (FOMC) decision days = the second day of each meeting. */
export const FOMC_DECISIONS = [
  "2026-01-28", "2026-03-18", "2026-04-29", "2026-06-17", "2026-07-29", "2026-09-16", "2026-10-28", "2026-12-09",
  // 2027 (tentative; the 26–27 Oct 2027 meeting is a strategy meeting with no rate decision)
  "2027-01-27", "2027-03-17", "2027-04-28", "2027-06-09", "2027-07-28", "2027-09-15", "2027-12-08",
];

/** Bank of England (MPC) announcement days. */
export const BOE_DECISIONS = [
  "2026-02-05", "2026-03-19", "2026-04-30", "2026-06-18", "2026-07-30", "2026-09-17", "2026-11-05", "2026-12-17",
  "2027-02-04", "2027-03-18", "2027-04-29", "2027-06-17", "2027-07-29", "2027-09-16", "2027-11-04", "2027-12-16",
];

/**
 * US data releases recognised from FRED's release calendar (the backup economic source).
 * `et` = US Eastern release time, converted to UK time automatically.
 */
export const FRED_RELEASES: { match: RegExp; title: string; impact: "High" | "Medium" | "Low"; et: string }[] = [
  { match: /^Consumer Price Index$/i, title: "US CPI (inflation)", impact: "High", et: "08:30" },
  { match: /^Employment Situation$/i, title: "US Non-Farm Payrolls (jobs)", impact: "High", et: "08:30" },
  { match: /^Gross Domestic Product$/i, title: "US GDP", impact: "High", et: "08:30" },
  { match: /^Personal Income and Outlays$/i, title: "US PCE inflation & spending", impact: "High", et: "08:30" },
  { match: /^Producer Price Index$/i, title: "US PPI (producer prices)", impact: "Medium", et: "08:30" },
  { match: /^Advance Monthly Sales for Retail/i, title: "US Retail Sales", impact: "Medium", et: "08:30" },
  { match: /^Job Openings and Labor Turnover/i, title: "US JOLTS job openings", impact: "Medium", et: "10:00" },
  { match: /^Unemployment Insurance Weekly Claims/i, title: "US Initial Jobless Claims", impact: "Low", et: "08:30" },
  { match: /^G\.17 Industrial Production/i, title: "US Industrial Production", impact: "Low", et: "09:15" },
  { match: /^Surveys of Consumers$/i, title: "US Consumer Sentiment (UMich)", impact: "Low", et: "10:00" },
];

/** Earnings: these always count as High impact (they move the whole index). */
export const MEGA_CAPS = ["AAPL", "MSFT", "NVDA", "AMZN", "GOOGL", "GOOG", "META", "TSLA", "AVGO"];

/** Other large companies whose earnings are shown (Medium impact). Add or remove tickers freely. */
export const LARGE_CAPS = [
  "BRK.B", "JPM", "V", "MA", "UNH", "XOM", "CVX", "WMT", "LLY", "JNJ", "PG", "HD", "COST", "ORCL", "NFLX",
  "AMD", "CRM", "BAC", "WFC", "KO", "PEP", "ADBE", "CSCO", "INTC", "DIS", "NKE", "MU", "QCOM", "IBM",
  "GS", "MS", "CAT", "BA", "FDX", "TGT", "LOW", "SBUX", "MCD", "PLTR", "UBER", "SNOW", "PANW", "LULU",
];

export const CALENDAR = {
  /**
   * Also show any company expected to report quarterly revenue above this (Low impact).
   * Off by default: providers report revenue in the company's own currency (e.g. yuan),
   * which lets smaller foreign companies slip in. Set e.g. 20e9 to switch on.
   */
  bigRevenueUsd: null as number | null,
  /** Max earnings rows per group (watchlist names always shown). */
  maxEarningsPerGroup: 8,
  /** Max economic rows per group. */
  maxEconomicPerGroup: 10,
  /** Days covered: today, then "This Week" = next 7 days, "Next 2 Weeks" = days 8–21. */
  daysAhead: 21,
  /** Countries kept from the FMP economic calendar (and minimum impact for each). */
  fmpCountries: { US: "Medium", UK: "Medium", GB: "Medium", EU: "High", EA: "High" } as Record<string, "High" | "Medium" | "Low">,
};

/** Default watchlist (Stage 5 will make this editable in the app). */
export const DEFAULT_WATCHLIST = ["NVDA", "AAPL", "MSFT", "TSLA", "AMD", "META"];
