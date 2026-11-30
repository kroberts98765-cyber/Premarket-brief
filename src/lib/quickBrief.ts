/**
 * "Today in 3 lines" and "Since yesterday", built only from data the app already has (no extra API calls).
 * Snapshots are kept in the browser, one per UK day.
 */
import type { Bias, Briefing, EtfSection, Tone, Trend } from "./types";
import { toneWord } from "./theme";

// ---------------- Today in 3 lines ----------------

export interface QuickLine {
  label: string;
  text: string;
  tone?: Tone;
}

/** "Yields rising, dollar strong: risk-off tone" → "yields rising, dollar strong". */
function macroDrivers(headline: string): string {
  const before = headline.split(":")[0].trim();
  return before ? before.charAt(0).toLowerCase() + before.slice(1) : "";
}

export function quickLines(b: Briefing): QuickLine[] {
  const drivers = macroDrivers(b.macro.headline);
  const top = b.stocks.today.slice(0, 3);
  return [
    { label: "Mood", text: drivers ? drivers.charAt(0).toUpperCase() + drivers.slice(1) : toneWord[b.macro.tone], tone: b.macro.tone },
    { label: "Events", text: b.calendar.headline },
    {
      label: "Watch",
      text: top.length ? top.map((s) => `${s.ticker} (${s.bias})`).join(" · ") : "No standout stocks right now",
    },
  ];
}

// ---------------- Since yesterday ----------------

export interface DaySnapshot {
  /** UK date of the briefing (YYYY-MM-DD). */
  date: string;
  tone: Tone;
  stocks: Record<string, Bias>;
  /** High-impact events in the next 3 weeks, as "date|title". */
  events: string[];
  etfTrends?: Record<string, { name: string; trend: Trend }>;
}

export interface Change {
  kind: "up" | "down" | "info";
  text: string;
}

const ukDate = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date(iso));

export function snapshotOf(b: Briefing, etfs?: EtfSection | null): DaySnapshot {
  const events = [...b.calendar.today, ...b.calendar.thisWeek, ...b.calendar.next2Weeks]
    .filter((e) => e.impact === "High")
    .map((e) => `${e.date}|${e.title}`);
  const snap: DaySnapshot = {
    date: ukDate(b.generatedAt),
    tone: b.macro.tone,
    stocks: Object.fromEntries(b.stocks.today.map((s) => [s.ticker, s.bias])),
    events,
  };
  if (etfs && !etfs.sample) {
    snap.etfTrends = {};
    for (const r of etfs.groups.flatMap((g) => g.rows)) if (r.available && r.trend !== "n/a") snap.etfTrends[r.symbol] = { name: r.name, trend: r.trend };
  }
  return snap;
}

const toneLabel = (t: Tone) => toneWord[t];
const trendRank: Record<Trend, number> = { Uptrend: 2, Mixed: 1, Downtrend: 0, "n/a": 1 };
const shortDay = (d: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(new Date(`${d}T12:00:00Z`));

/** What's different between an earlier day's snapshot and now. Most important first, max 6. */
export function diffSnapshots(prev: DaySnapshot, cur: DaySnapshot): Change[] {
  const out: Change[] = [];
  if (prev.tone !== cur.tone) {
    const better = (["negative", "mixed", "neutral", "positive"] as Tone[]).indexOf(cur.tone) > (["negative", "mixed", "neutral", "positive"] as Tone[]).indexOf(prev.tone);
    out.push({ kind: better ? "up" : "down", text: `Mood: ${toneLabel(prev.tone)} → ${toneLabel(cur.tone)}` });
  }

  const added = Object.keys(cur.stocks).filter((t) => !(t in prev.stocks));
  const dropped = Object.keys(prev.stocks).filter((t) => !(t in cur.stocks));
  if (added.length) out.push({ kind: "info", text: `New on today's list: ${added.slice(0, 5).join(", ")}${added.length > 5 ? ` +${added.length - 5}` : ""}` });
  if (dropped.length) out.push({ kind: "info", text: `Dropped off: ${dropped.slice(0, 5).join(", ")}${dropped.length > 5 ? ` +${dropped.length - 5}` : ""}` });
  for (const t of Object.keys(cur.stocks)) {
    const a = prev.stocks[t];
    const b = cur.stocks[t];
    if (a && a !== b) out.push({ kind: b === "bullish" ? "up" : b === "bearish" ? "down" : "info", text: `${t}: ${a} → ${b}` });
  }

  if (prev.etfTrends && cur.etfTrends) {
    const flips = Object.entries(cur.etfTrends)
      .filter(([sym, v]) => prev.etfTrends![sym] && prev.etfTrends![sym].trend !== v.trend)
      .map(([sym, v]) => ({ sym, name: v.name, from: prev.etfTrends![sym].trend, to: v.trend }));
    for (const f of flips.slice(0, 3))
      out.push({ kind: trendRank[f.to] > trendRank[f.from] ? "up" : "down", text: `${f.name}: ${f.from} → ${f.to}` });
    if (flips.length > 3) out.push({ kind: "info", text: `+${flips.length - 3} more ETF/index trend changes` });
  }

  const newEvents = cur.events.filter((e) => !prev.events.includes(e) && e.split("|")[0] > prev.date);
  for (const e of newEvents.slice(0, 2)) {
    const [date, title] = e.split("|");
    out.push({ kind: "info", text: `New on the calendar: ${title} (${shortDay(date)})` });
  }
  return out.slice(0, 6);
}

// ---------------- Storage (browser) ----------------

const KEY = "pmb:daySnapshots:v1";

export function loadSnapshots(): DaySnapshot[] {
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as DaySnapshot[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** Save/replace today's snapshot; keep the last 7 days. ETF trends are kept if this update lacks them. */
export function saveSnapshot(snap: DaySnapshot): DaySnapshot[] {
  const list = loadSnapshots();
  const existing = list.find((s) => s.date === snap.date);
  const merged = { ...snap, etfTrends: snap.etfTrends ?? existing?.etfTrends };
  const next = [...list.filter((s) => s.date !== snap.date), merged].sort((a, b) => a.date.localeCompare(b.date)).slice(-7);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* not important */
  }
  return next;
}

/** The most recent snapshot from an earlier day than `date`. */
export function previousSnapshot(list: DaySnapshot[], date: string): DaySnapshot | undefined {
  return [...list].filter((s) => s.date < date).sort((a, b) => b.date.localeCompare(a.date))[0];
}

export { shortDay };
