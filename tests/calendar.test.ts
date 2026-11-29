import { afterEach, describe, expect, it, vi } from "vitest";
import { buildCalendar, calendarHeadline, earningsToEvents } from "@/lib/calendarBuild";
import { Recorder } from "@/lib/sources/http";
import { etToUk } from "@/lib/tz";
import type { CalendarEvent } from "@/lib/types";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const NOW = new Date("2026-11-29T07:00:00Z"); // Sunday 29 Nov 2026, 07:00 UK

afterEach(() => vi.unstubAllGlobals());

describe("US → UK time conversion", () => {
  it("08:30 New York = 13:30 UK normally", () => {
    expect(etToUk("2026-12-11", "08:30")).toEqual({ date: "2026-12-11", time: "13:30" });
  });
  it("handles the March gap when US clocks change first (Fed 14:00 NY = 18:00 UK)", () => {
    expect(etToUk("2027-03-17", "14:00").time).toBe("18:00");
  });
  it("handles summer time on both sides", () => {
    expect(etToUk("2026-06-17", "14:00").time).toBe("19:00");
  });
});

describe("Earnings filter", () => {
  const raw = [
    { symbol: "NVDA", date: "2026-12-02", hour: "amc", epsEstimate: 1.1, revenueEstimate: 60e9 },
    { symbol: "TINY", date: "2026-12-02", hour: "bmo", epsEstimate: 0.01, revenueEstimate: 5e6 },
    { symbol: "AMD", date: "2026-12-03", hour: "amc", epsEstimate: 0.9, revenueEstimate: 8e9 },
    { symbol: "BIGCO", date: "2026-12-03", hour: "bmo", epsEstimate: 2, revenueEstimate: 20e9 },
    { symbol: "SMALLWL", date: "2026-12-04", hour: "bmo", epsEstimate: 0.2, revenueEstimate: 1e8 },
  ];
  const ev = earningsToEvents(raw, ["AMD", "SMALLWL"]);
  it("keeps mega caps, large caps, big revenue and watchlist; drops tiny companies", () => {
    expect(ev.map((e) => e.title)).toEqual(["NVDA earnings", "AMD earnings", "BIGCO earnings", "SMALLWL earnings"]);
  });
  it("tags impact and watchlist", () => {
    expect(ev.find((e) => e.title.startsWith("NVDA"))).toMatchObject({ impact: "High", time: "After US close" });
    expect(ev.find((e) => e.title.startsWith("SMALLWL"))).toMatchObject({ impact: "Medium", watchlist: true });
    expect(ev.find((e) => e.title.startsWith("BIGCO"))!.impact).toBe("Low");
    expect(ev[0].detail).toBe("EPS est. $1.10 · Revenue est. $60.0bn");
  });
});

describe("Calendar headline", () => {
  const e = (date: string, title: string, impact: CalendarEvent["impact"], time = "13:30", kind: CalendarEvent["kind"] = "economic"): CalendarEvent => ({ date, title, impact, time, kind });
  it("names today's high-impact events first", () => {
    expect(calendarHeadline([e("2026-11-30", "US CPI (inflation)", "High")], [], [])).toBe("Today: US CPI 13:30");
  });
  it("otherwise points to the big one this week", () => {
    expect(calendarHeadline([], [e("2026-12-04", "US Non-Farm Payrolls (jobs)", "High")], [])).toBe("Quiet today; US Non-Farm Payrolls on Fri 13:30 is the big one this week");
  });
  it("adds an earnings count", () => {
    const earn = [e("2026-12-01", "A earnings", "Medium", "After US close", "earnings"), e("2026-12-02", "B earnings", "Medium", "Before US open", "earnings")];
    expect(calendarHeadline([], earn, [e("2026-12-09", "Fed (FOMC) rate decision", "High", "19:00")])).toBe(
      "Quiet week ahead; next big event: Fed rate decision on Wed 9 Dec · 2 big earnings this week",
    );
  });
});

describe("buildCalendar sources and fallbacks", () => {
  it("uses FMP economic calendar, merges related releases, drops duplicate central bank rows, adds Fed + BoE", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.includes("economic-calendar"))
        return json([
          { date: "2026-12-01 13:30:00", country: "US", event: "CPI YoY", impact: "High", estimate: 3.1, previous: 3.0 },
          { date: "2026-12-01 13:30:00", country: "US", event: "Core CPI MoM", impact: "Medium" },
          { date: "2026-12-02 07:00:00", country: "UK", event: "GDP MoM", impact: "Medium" },
          { date: "2026-12-02 09:00:00", country: "JP", event: "Tankan", impact: "High" },
          { date: "2026-12-09 19:00:00", country: "US", event: "Fed Interest Rate Decision", impact: "High" },
          { date: "2026-12-03 10:00:00", country: "UK", event: "Construction PMI", impact: "Low" },
        ]);
      if (url.includes("calendar/earnings")) return json({ earningsCalendar: [{ symbol: "AVGO", date: "2026-12-10", hour: "amc", epsEstimate: 1.5, revenueEstimate: 17e9 }] });
      return new Response("nope", { status: 404 });
    }));
    const rec = new Recorder();
    const c = await buildCalendar({ fmp: "k", finnhub: "k" }, rec, NOW);
    const titles = [...c.today, ...c.thisWeek, ...c.next2Weeks].map((e) => e.title);
    expect(titles).toContain("CPI YoY");
    expect(titles).not.toContain("Core CPI MoM"); // merged into CPI row
    expect(titles).toContain("GDP MoM");
    expect(titles).not.toContain("Tankan"); // Japan filtered out
    expect(titles).not.toContain("Construction PMI"); // low impact filtered out
    expect(titles.filter((t) => /Fed/.test(t))).toEqual(["Fed (FOMC) rate decision"]); // only our own row
    expect(titles).toContain("Bank of England rate decision"); // 17 Dec
    expect(titles).toContain("AVGO earnings");
    const cpi = c.thisWeek.find((e) => e.title === "CPI YoY")!;
    expect(cpi).toMatchObject({ date: "2026-12-01", time: "13:30", region: "US", impact: "High" });
    expect(cpi.detail).toBe("Forecast 3.1 · Previous 3 · +1 related");
    expect(c.headline).toContain("CPI YoY on Tue 13:30");
  });

  it("falls back to FRED release dates when FMP calendar isn't on the free plan", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.includes("financialmodelingprep")) return new Response("Premium", { status: 402 });
      if (url.includes("releases/dates"))
        return json({ release_dates: [
          { release_name: "Employment Situation", date: "2026-12-04" },
          { release_name: "H.15 Selected Interest Rates", date: "2026-12-04" },
          { release_name: "Consumer Price Index", date: "2026-12-10" },
        ] });
      return new Response("nope", { status: 404 });
    }));
    const rec = new Recorder();
    const c = await buildCalendar({ fmp: "k", fred: "k" }, rec, NOW);
    const nfp = c.thisWeek.find((e) => e.title.startsWith("US Non-Farm"))!;
    expect(nfp).toMatchObject({ date: "2026-12-04", time: "13:30", impact: "High" });
    expect([...c.thisWeek, ...c.next2Weeks].some((e) => e.title.startsWith("H.15"))).toBe(false);
    expect(c.notes!.some((n) => n.includes("FRED"))).toBe(true);
    expect(c.notes!.some((n) => n.includes("Earnings dates unavailable"))).toBe(true);
  });

  it("still shows central bank dates when every feed is down", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("down"); }));
    const c = await buildCalendar({ fmp: "k", fred: "k", finnhub: "k" }, new Recorder(), NOW);
    expect(c.next2Weeks.map((e) => e.title)).toContain("Bank of England rate decision");
    expect(c.thisWeek.length + c.next2Weeks.length).toBeGreaterThan(0);
  });
});
