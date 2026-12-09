import { describe, expect, it } from "vitest";
import { cleanPrefs, filterEvents, filterNews, keepEvent } from "@/lib/prefs";
import type { CalendarEvent, NewsItem } from "@/lib/types";

const now = Date.parse("2026-12-09T12:00:00Z");
const news = (headline: string, hoursAgo = 1): NewsItem => ({ headline, source: "X", datetime: new Date(now - hoursAgo * 3600_000).toISOString(), tags: [] });
const ev = (impact: CalendarEvent["impact"], watchlist = false): CalendarEvent => ({ date: "2026-12-09", title: `${impact} event`, impact, kind: "economic", watchlist });

describe("View and noise filter", () => {
  it("falls back to the defaults for unknown saved values", () => {
    expect(cleanPrefs(null)).toEqual({ view: "swing", noise: "normal" });
    expect(cleanPrefs({ view: "long", noise: "strict" })).toEqual({ view: "long", noise: "strict" });
    expect(cleanPrefs({ view: "yolo", noise: 3 })).toEqual({ view: "swing", noise: "normal" });
  });

  it("hides price-target tweaks, round-ups and repeats, but nothing when off", () => {
    const items = [
      news("Nvidia beats on revenue as data-centre sales jump"),
      news("Morgan Stanley raises Apple price target to $260"),
      news("Stocks making the biggest moves midday: Tesla, Oracle"),
      news("Nvidia beats on revenue as data-centre sales jump!"),
    ];
    const r = filterNews(items, "normal", now);
    expect(r.shown.map((n) => n.headline)).toEqual(["Nvidia beats on revenue as data-centre sales jump"]);
    expect(r.hidden).toHaveLength(3);
    expect(filterNews(items, "off", now).shown).toHaveLength(4);
  });

  it("strict also hides headlines older than a day", () => {
    const r = filterNews([news("Fed holds rates", 30), news("Oil jumps on supply cut", 2)], "strict", now);
    expect(r.shown.map((n) => n.headline)).toEqual(["Oil jumps on supply cut"]);
    expect(filterNews([news("Fed holds rates", 30)], "normal", now).shown).toHaveLength(1);
  });

  it("filters calendar events by importance, always keeping watchlist results", () => {
    expect(keepEvent(ev("Low"), "normal")).toBe(false);
    expect(keepEvent(ev("Medium"), "normal")).toBe(true);
    expect(keepEvent(ev("Medium"), "strict")).toBe(false);
    expect(keepEvent(ev("High"), "strict")).toBe(true);
    expect(keepEvent(ev("Low", true), "strict")).toBe(true);
    expect(filterEvents([ev("Low"), ev("High"), ev("Medium")], "strict")).toMatchObject({ hidden: 2 });
  });
});
