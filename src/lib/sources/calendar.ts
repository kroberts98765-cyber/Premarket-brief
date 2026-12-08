import { SETTINGS } from "@/config/settings";
import { CALENDAR, FRED_RELEASES } from "@/config/calendar";
import type { CalendarEvent, Impact } from "../types";
import { fetchJson, type Recorder } from "./http";
import { etToUk, toUk } from "../tz";

const TTL = SETTINGS.cacheSeconds.calendar;
const RANK: Record<Impact, number> = { High: 3, Medium: 2, Low: 1 };
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Central bank decisions are handled from the settings file, so drop them from feeds to avoid duplicates. */
const CENTRAL_BANK = /interest rate decision|fomc|fed funds|federal funds|bank rate|boe |mpc|monetary policy (statement|summary)|press conference/i;

function fmtNum(v: unknown, unit = ""): string | null {
  const n = num(v);
  return n === null ? null : `${n}${unit}`;
}

// ---------------- Economic: FMP (primary) ----------------

/** FMP /stable/economic-calendar. Times are UTC. Related releases at the same moment are merged into one row. */
export async function fmpEconomic(key: string, from: string, to: string, rec: Recorder): Promise<CalendarEvent[] | null> {
  const url = `https://financialmodelingprep.com/stable/economic-calendar?from=${from}&to=${to}&apikey=${encodeURIComponent(key)}`;
  const d = await fetchJson<unknown>(url, "fmp", rec, "economic calendar", TTL);
  if (!Array.isArray(d)) {
    if (d) rec.fail("fmp", "economic calendar: not available with this key");
    return null;
  }
  rec.success("fmp");
  const groups = new Map<string, { rows: Record<string, unknown>[]; impact: Impact; region: string; uk: { date: string; time: string } }>();
  for (const r of d as Record<string, unknown>[]) {
    const country = String(r.country ?? "").toUpperCase();
    const min = CALENDAR.fmpCountries[country];
    const impact = (["High", "Medium", "Low"].includes(String(r.impact)) ? r.impact : "Low") as Impact;
    const name = String(r.event ?? "");
    if (!min || RANK[impact] < RANK[min] || !name || CENTRAL_BANK.test(name)) continue;
    const raw = String(r.date ?? "");
    const instant = new Date(raw.includes("T") ? raw : `${raw.replace(" ", "T")}Z`);
    if (Number.isNaN(instant.getTime())) continue;
    const uk = toUk(instant);
    const region = country === "GB" ? "UK" : country === "EA" ? "EU" : country;
    const k = `${region}|${instant.toISOString()}`;
    const g = groups.get(k) ?? { rows: [], impact, region, uk };
    g.rows.push(r);
    if (RANK[impact] > RANK[g.impact]) g.impact = impact;
    groups.set(k, g);
  }
  return [...groups.values()].map(({ rows, impact, region, uk }) => {
    rows.sort((a, b) => RANK[(b.impact as Impact) ?? "Low"] - RANK[(a.impact as Impact) ?? "Low"]);
    const main = rows[0];
    const bits = [
      fmtNum(main.estimate) && `Forecast ${fmtNum(main.estimate)}`,
      fmtNum(main.previous) && `Previous ${fmtNum(main.previous)}`,
      fmtNum(main.actual) && `Actual ${fmtNum(main.actual)}`,
    ].filter(Boolean);
    const extra = rows.length > 1 ? `+${rows.length - 1} related` : "";
    return {
      date: uk.date,
      time: uk.time === "00:00" ? undefined : uk.time,
      title: String(main.event),
      region,
      impact,
      kind: "economic" as const,
      detail: [...bits, extra].filter(Boolean).join(" · ") || undefined,
    };
  });
}

// ---------------- Economic: FRED release dates (backup, US only) ----------------

export async function fredReleaseDates(key: string, from: string, to: string, rec: Recorder): Promise<CalendarEvent[] | null> {
  const url =
    `https://api.stlouisfed.org/fred/releases/dates?api_key=${encodeURIComponent(key)}&file_type=json` +
    `&realtime_start=${from}&realtime_end=${to}&include_release_dates_with_no_data=true&sort_order=asc&limit=1000`;
  const d = await fetchJson<{ release_dates?: { release_name: string; date: string }[] }>(url, "fred", rec, "release dates", TTL, SETTINGS.slowTimeoutMs);
  if (!d?.release_dates) return null;
  rec.success("fred");
  const out: CalendarEvent[] = [];
  const seen = new Set<string>();
  for (const r of d.release_dates) {
    if (r.date < from || r.date > to) continue;
    const m = FRED_RELEASES.find((x) => x.match.test(r.release_name));
    if (!m || seen.has(`${m.title}|${r.date}`)) continue;
    seen.add(`${m.title}|${r.date}`);
    const uk = etToUk(r.date, m.et);
    out.push({ date: uk.date, time: uk.time, title: m.title, region: "US", impact: m.impact, kind: "economic" });
  }
  return out;
}

// ---------------- Earnings ----------------

export interface RawEarning {
  symbol: string;
  date: string;
  hour?: string; // bmo | amc | dmh
  epsEstimate?: number | null;
  revenueEstimate?: number | null;
  epsActual?: number | null;
  revenueActual?: number | null;
}

export async function finnhubEarnings(key: string, from: string, to: string, rec: Recorder, ttl = TTL): Promise<RawEarning[] | null> {
  const url = `https://finnhub.io/api/v1/calendar/earnings?from=${from}&to=${to}&token=${encodeURIComponent(key)}`;
  const d = await fetchJson<{ earningsCalendar?: Record<string, unknown>[] }>(url, "finnhub", rec, "earnings calendar", ttl);
  if (!d?.earningsCalendar) return null;
  rec.success("finnhub");
  return d.earningsCalendar.map((r) => ({
    symbol: String(r.symbol ?? ""),
    date: String(r.date ?? ""),
    hour: typeof r.hour === "string" ? r.hour : undefined,
    epsEstimate: num(r.epsEstimate),
    revenueEstimate: num(r.revenueEstimate),
    epsActual: num(r.epsActual),
    revenueActual: num(r.revenueActual),
  }));
}

export async function fmpEarnings(key: string, from: string, to: string, rec: Recorder, ttl = TTL): Promise<RawEarning[] | null> {
  const url = `https://financialmodelingprep.com/stable/earnings-calendar?from=${from}&to=${to}&apikey=${encodeURIComponent(key)}`;
  const d = await fetchJson<unknown>(url, "fmp", rec, "earnings calendar", ttl);
  if (!Array.isArray(d)) {
    if (d) rec.fail("fmp", "earnings calendar: not available with this key");
    return null;
  }
  rec.success("fmp");
  return (d as Record<string, unknown>[]).map((r) => ({
    symbol: String(r.symbol ?? ""),
    date: String(r.date ?? "").slice(0, 10),
    hour: typeof r.time === "string" ? r.time : undefined,
    epsEstimate: num(r.epsEstimated),
    revenueEstimate: num(r.revenueEstimated),
    epsActual: num(r.epsActual),
    revenueActual: num(r.revenueActual),
  }));
}
