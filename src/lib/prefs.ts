/**
 * Your view (Day, Swing or Long-term) and noise filter, and the rules they apply.
 * Shared by the browser and the server. Switch the view any time: nothing is removed,
 * the view only changes what comes first and which defaults are used.
 */
import type { CalendarEvent, NewsItem } from "@/lib/types";

export type View = "day" | "swing" | "long";
export type Noise = "off" | "normal" | "strict";

export interface Prefs {
  view: View;
  noise: Noise;
}

export const DEFAULT_PREFS: Prefs = { view: "swing", noise: "normal" };

export const VIEWS: { id: View; label: string; blurb: string }[] = [
  { id: "day", label: "Day", blurb: "Today's moves, today's news and today's events first." },
  { id: "swing", label: "Swing", blurb: "This week's names, upcoming results and 1–4 week trends first." },
  { id: "long", label: "Long-term", blurb: "Long-term scores, the shortlist and the big picture first." },
];

export const NOISE_LEVELS: { id: Noise; label: string; blurb: string }[] = [
  { id: "off", label: "Off", blurb: "Show everything." },
  { id: "normal", label: "Normal", blurb: "Hide low-importance events, price-target tweaks, round-ups and repeated stories." },
  { id: "strict", label: "Strict", blurb: "Also hide medium-importance events and headlines older than a day." },
];

/** Check a saved value and fall back to the default for anything unknown. */
export function cleanPrefs(v: unknown): Prefs {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return {
    view: VIEWS.some((x) => x.id === o.view) ? (o.view as View) : DEFAULT_PREFS.view,
    noise: NOISE_LEVELS.some((x) => x.id === o.noise) ? (o.noise as Noise) : DEFAULT_PREFS.noise,
  };
}

/** Headlines that rarely move a price: analyst price-target tweaks and market round-ups. */
const LOW_VALUE: RegExp[] = [
  /\bprice target\b|\bPT\b|\btarget (raised|lowered|cut|boosted|trimmed)\b/i,
  /\b(stocks?|shares?) (to watch|making the biggest moves|moving (in|after|before))\b|\b(midday|premarket|pre-market|after-hours|biggest) (movers|stock movers)\b|\bmarket wrap\b|\bstocks? (on the move|in focus)\b/i,
];

const key = (h: string) => h.toLowerCase().replace(/[^a-z0-9 ]+/g, "").replace(/\s+/g, " ").trim().slice(0, 60);

/** Split headlines into the ones to show and the ones the noise filter hides. */
export function filterNews(items: NewsItem[], noise: Noise, now = Date.now()): { shown: NewsItem[]; hidden: NewsItem[] } {
  if (noise === "off") return { shown: items, hidden: [] };
  const shown: NewsItem[] = [];
  const hidden: NewsItem[] = [];
  const seen = new Set<string>();
  for (const n of items) {
    const k = key(n.headline);
    const repeat = seen.has(k);
    seen.add(k);
    const old = noise === "strict" && now - new Date(n.datetime).getTime() > 24 * 3600_000;
    if (repeat || old || LOW_VALUE.some((r) => r.test(n.headline))) hidden.push(n);
    else shown.push(n);
  }
  return { shown, hidden };
}

/** Calendar events the noise filter keeps. Results for your watchlist stocks are always kept. */
export function keepEvent(e: CalendarEvent, noise: Noise): boolean {
  if (noise === "off" || e.watchlist || e.impact === "High") return true;
  return noise === "normal" ? e.impact !== "Low" : false;
}

export function filterEvents(events: CalendarEvent[], noise: Noise): { shown: CalendarEvent[]; hidden: number } {
  const shown = events.filter((e) => keepEvent(e, noise));
  return { shown, hidden: events.length - shown.length };
}

/** The Screener's starting sort for each view (used until you pick your own). */
export const SCREENER_SORT: Record<View, { sort: "d1" | "m1" | "o"; dir: "desc" }> = {
  day: { sort: "d1", dir: "desc" },
  swing: { sort: "m1", dir: "desc" },
  long: { sort: "o", dir: "desc" },
};

/** The price chart's starting range for each view. */
export const CHART_RANGE: Record<View, "1W" | "1M" | "3M" | "1Y"> = { day: "1W", swing: "3M", long: "1Y" };
