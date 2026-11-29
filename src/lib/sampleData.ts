import type { Briefing, CalendarEvent } from "./types";
import { addDays, ukToday } from "./time";

/**
 * Made-up data so the app works before any API keys are added.
 * Dates are generated relative to today so the calendar groups make sense.
 */
export function sampleBriefing(now = new Date()): Briefing {
  const today = ukToday(now);
  const events: CalendarEvent[] = [
    { date: today, time: "13:30", title: "US Initial Jobless Claims", region: "US", impact: "Medium", kind: "economic" },
    { date: today, time: "21:05", title: "SAMPLE Corp earnings (after close)", region: "US", impact: "Medium", kind: "earnings" },
    { date: addDays(today, 1), time: "13:30", title: "US CPI (Consumer Prices)", region: "US", impact: "High", kind: "economic" },
    { date: addDays(today, 2), time: "07:00", title: "UK GDP (monthly)", region: "UK", impact: "Medium", kind: "economic" },
    { date: addDays(today, 3), time: "15:00", title: "US Consumer Sentiment", region: "US", impact: "Low", kind: "economic" },
    { date: addDays(today, 8), time: "12:00", title: "Bank of England rate decision", region: "UK", impact: "High", kind: "central-bank" },
    { date: addDays(today, 9), time: "19:00", title: "Fed (FOMC) rate decision", region: "US", impact: "High", kind: "central-bank" },
    { date: addDays(today, 11), time: "13:30", title: "US Non-Farm Payrolls (jobs)", region: "US", impact: "High", kind: "economic" },
  ];

  const inRange = (e: CalendarEvent, from: number, to: number) =>
    e.date >= addDays(today, from) && e.date <= addDays(today, to);

  return {
    generatedAt: now.toISOString(),
    sampleMode: true,
    macro: {
      headline: "Yields edging up, dollar firm: cautious, slightly risk-off tone",
      tone: "negative",
      items: [
        { label: "US 10-year yield", value: "4.32%", note: "+5 bp", tone: "negative" },
        { label: "Dollar index", value: "104.8", note: "+0.3%", tone: "negative" },
        { label: "VIX (fear gauge)", value: "16.4", note: "+0.9", tone: "negative" },
        { label: "Oil (WTI)", value: "$76.10", note: "-0.8%", tone: "neutral" },
        { label: "Gold", value: "$2,410", note: "+0.4%", tone: "neutral" },
        { label: "GBP/USD", value: "1.2650", note: "-0.2%", tone: "neutral" },
      ],
      notes: ["Sample figures only. Add API keys in Vercel to see live data."],
      sample: true,
    },
    markets: {
      headline: "US futures flat, FTSE slightly up; Tech leading, Utilities lagging",
      tone: "mixed",
      items: [
        { label: "S&P 500", value: "5,480", note: "+0.1%", tone: "positive" },
        { label: "Nasdaq", value: "17,950", note: "+0.3%", tone: "positive" },
        { label: "Dow Jones", value: "39,800", note: "-0.1%", tone: "negative" },
        { label: "FTSE 100", value: "8,210", note: "+0.2%", tone: "positive" },
      ],
      sectors: [
        { symbol: "XLK", name: "Technology", changePct: 1.1 },
        { symbol: "XLC", name: "Communication", changePct: 0.7 },
        { symbol: "XLY", name: "Consumer Discretionary", changePct: 0.4 },
        { symbol: "XLF", name: "Financials", changePct: 0.2 },
        { symbol: "XLI", name: "Industrials", changePct: 0.1 },
        { symbol: "XLB", name: "Materials", changePct: -0.1 },
        { symbol: "XLE", name: "Energy", changePct: -0.3 },
        { symbol: "XLV", name: "Health Care", changePct: -0.4 },
        { symbol: "XLP", name: "Consumer Staples", changePct: -0.5 },
        { symbol: "XLRE", name: "Real Estate", changePct: -0.7 },
        { symbol: "XLU", name: "Utilities", changePct: -0.9 },
      ],
      sample: true,
    },
    stocks: {
      headline: "3 stocks with notable activity to monitor today",
      today: [
        { ticker: "SMPL", name: "Sample Corp", score: 78, reason: "Up 4% pre-market on twice normal volume ahead of earnings.", catalyst: "Earnings after close", bias: "bullish" },
        { ticker: "DEMO", name: "Demo Industries", score: 64, reason: "Near its 52-week high while its sector leads the market.", catalyst: "Sector strength", bias: "watch" },
        { ticker: "TEST", name: "Test Holdings", score: 58, reason: "Down 3% after an analyst downgrade.", catalyst: "Downgrade", bias: "bearish" },
      ],
      week: [
        { ticker: "DEMO", name: "Demo Industries", score: 70, reason: "Tech-sector name that fits the current top-down picture.", catalyst: "CPI on " + addDays(today, 1), bias: "watch" },
        { ticker: "SMPL", name: "Sample Corp", score: 66, reason: "Reports earnings this week; options imply a large move.", catalyst: "Earnings", bias: "watch" },
      ],
      sample: true,
    },
    calendar: {
      headline: "US CPI tomorrow is the big one this week",
      today: events.filter((e) => inRange(e, 0, 0)),
      thisWeek: events.filter((e) => inRange(e, 1, 6)),
      next2Weeks: events.filter((e) => inRange(e, 7, 20)),
      sample: true,
    },
    sources: [
      { name: "Sample data", state: "ok", sample: true, delay: "Not real market data" },
    ],
  };
}
