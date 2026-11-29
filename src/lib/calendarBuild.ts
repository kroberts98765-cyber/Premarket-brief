import { BOE_DECISIONS, CALENDAR, DEFAULT_WATCHLIST, FOMC_DECISIONS, LARGE_CAPS, MEGA_CAPS } from "@/config/calendar";
import type { Briefing, CalendarEvent, Impact } from "./types";
import type { Keys } from "./market";
import type { Recorder } from "./sources/http";
import { finnhubEarnings, fmpEarnings, fmpEconomic, fredReleaseDates, type RawEarning } from "./sources/calendar";
import { addDays, formatUkDay, ukToday } from "./time";
import { etToUk } from "./tz";

type CalendarSection = Briefing["calendar"];
const RANK: Record<Impact, number> = { High: 3, Medium: 2, Low: 1 };

function centralBanks(from: string, to: string): CalendarEvent[] {
  const fed = FOMC_DECISIONS.filter((d) => d >= from && d <= to).map((d) => {
    const uk = etToUk(d, "14:00");
    return { date: uk.date, time: uk.time, title: "Fed (FOMC) rate decision", region: "US", impact: "High" as const, kind: "central-bank" as const, detail: "Statement 14:00 New York, press conference 30 min later" };
  });
  const boe = BOE_DECISIONS.filter((d) => d >= from && d <= to).map((d) => ({
    date: d, time: "12:00", title: "Bank of England rate decision", region: "UK", impact: "High" as const, kind: "central-bank" as const,
  }));
  return [...fed, ...boe];
}

function money(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(1)}bn`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(0)}m`;
  return `$${n.toFixed(0)}`;
}

const HOUR: Record<string, string> = { bmo: "Before US open", amc: "After US close", dmh: "During US hours" };

export function earningsToEvents(raw: RawEarning[], watchlist: string[]): CalendarEvent[] {
  const wl = new Set(watchlist.map((s) => s.toUpperCase()));
  const seen = new Set<string>();
  const out: (CalendarEvent & { rev: number })[] = [];
  for (const r of raw) {
    const sym = r.symbol.toUpperCase();
    if (!sym || !r.date || seen.has(`${sym}|${r.date}`)) continue;
    const rev = r.revenueEstimate ?? 0;
    const mega = MEGA_CAPS.includes(sym);
    const large = LARGE_CAPS.includes(sym) || (CALENDAR.bigRevenueUsd !== null && rev >= CALENDAR.bigRevenueUsd);
    const onList = wl.has(sym);
    if (!mega && !large && !onList) continue;
    seen.add(`${sym}|${r.date}`);
    const impact: Impact = mega ? "High" : onList || LARGE_CAPS.includes(sym) ? "Medium" : "Low";
    const est = [
      r.epsEstimate != null && `EPS est. $${r.epsEstimate.toFixed(2)}`,
      r.revenueEstimate != null && r.revenueEstimate > 0 && `Revenue est. ${money(r.revenueEstimate)}`,
    ].filter(Boolean);
    out.push({
      date: r.date,
      time: r.hour ? HOUR[r.hour.toLowerCase()] : undefined,
      title: `${sym} earnings`,
      symbol: sym,
      region: "US",
      impact,
      kind: "earnings",
      detail: est.join(" · ") || undefined,
      watchlist: onList || undefined,
      rev,
    });
  }
  return out.map(({ rev: _rev, ...e }) => e);
}

/** Sort within a day: real clock times in order; "before open" early, "after close" late. */
function sortKey(e: CalendarEvent): string {
  const t = e.time ?? "";
  const clock = /^\d\d:\d\d$/.test(t) ? t : t.startsWith("Before") ? "06:00" : t.startsWith("After") ? "21:30" : t.startsWith("During") ? "16:00" : "23:59";
  return `${e.date} ${clock}`;
}

function limitGroup(events: CalendarEvent[]): CalendarEvent[] {
  const econ = events.filter((e) => e.kind !== "earnings").sort((a, b) => RANK[b.impact] - RANK[a.impact]).slice(0, CALENDAR.maxEconomicPerGroup);
  const earn = events.filter((e) => e.kind === "earnings");
  const keep = earn.filter((e) => e.watchlist);
  const rest = earn.filter((e) => !e.watchlist).sort((a, b) => RANK[b.impact] - RANK[a.impact]).slice(0, Math.max(0, CALENDAR.maxEarningsPerGroup - keep.length));
  return [...econ, ...keep, ...rest].sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
}

const shortTitle = (t: string) => t.replace(/\s*\(.*?\)\s*/g, " ").trim();
const shortTime = (e: CalendarEvent) => (e.time && /^\d\d:\d\d$/.test(e.time) ? ` ${e.time}` : e.time?.startsWith("After") ? " after close" : e.time?.startsWith("Before") ? " pre-market" : "");

export function calendarHeadline(today: CalendarEvent[], week: CalendarEvent[], next: CalendarEvent[]): string {
  const todayHigh = today.filter((e) => e.impact === "High");
  let h: string;
  if (todayHigh.length > 0) {
    const names = todayHigh.slice(0, 2).map((e) => `${shortTitle(e.title)}${shortTime(e)}`);
    h = `Today: ${names.join(", ")}${todayHigh.length > 2 ? ` +${todayHigh.length - 2} more` : ""}`;
  } else {
    const wk = week.find((e) => e.impact === "High");
    const nx = next.find((e) => e.impact === "High");
    if (wk) h = `Quiet today; ${shortTitle(wk.title)} on ${formatUkDay(wk.date).split(" ")[0]}${shortTime(wk)} is the big one this week`;
    else if (nx) h = `Quiet week ahead; next big event: ${shortTitle(nx.title)} on ${formatUkDay(nx.date)}`;
    else h = "No major events in the next 3 weeks";
  }
  const earnings = [...today, ...week].filter((e) => e.kind === "earnings").length;
  if (earnings >= 2 && h.length < 70) h += ` · ${earnings} big earnings this week`;
  return h;
}

export async function buildCalendar(keys: Keys, rec: Recorder, now = new Date(), watchlist = DEFAULT_WATCHLIST): Promise<CalendarSection> {
  const today = ukToday(now);
  const end = addDays(today, CALENDAR.daysAhead);
  const notes: string[] = [];

  // Economic: FMP first (US/UK/EU with impact levels), FRED release dates as US-only backup.
  let econ: CalendarEvent[] | null = null;
  if (keys.fmp) econ = await fmpEconomic(keys.fmp, today, end, rec).catch(() => null);
  if (!econ && keys.fred) {
    econ = await fredReleaseDates(keys.fred, today, end, rec).catch(() => null);
    if (econ) notes.push("Economic data: US releases from FRED (UK data releases need FMP's calendar).");
  }
  if (!econ) notes.push("Economic data releases unavailable right now; central bank dates still shown.");

  // Earnings: Finnhub first, FMP backup.
  let raw: RawEarning[] | null = null;
  if (keys.finnhub) raw = await finnhubEarnings(keys.finnhub, today, end, rec).catch(() => null);
  if (!raw && keys.fmp) raw = await fmpEarnings(keys.fmp, today, end, rec).catch(() => null);
  if (!raw) notes.push("Earnings dates unavailable right now.");

  const all = [...centralBanks(today, end), ...(econ ?? []), ...earningsToEvents(raw ?? [], watchlist)].filter((e) => e.date >= today && e.date <= end);

  const inRange = (e: CalendarEvent, a: number, b: number) => e.date >= addDays(today, a) && e.date <= addDays(today, b);
  const todayEv = limitGroup(all.filter((e) => inRange(e, 0, 0)));
  const week = limitGroup(all.filter((e) => inRange(e, 1, 7)));
  const next = limitGroup(all.filter((e) => inRange(e, 8, CALENDAR.daysAhead)));

  notes.push("Earnings shown for mega caps (High), large caps and your watchlist. Times in UK time.");
  return { headline: calendarHeadline(todayEv, week, next), today: todayEv, thisWeek: week, next2Weeks: next, notes };
}
