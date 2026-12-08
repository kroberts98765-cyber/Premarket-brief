/**
 * About a year of daily values for each Macro number, for the small charts on the Macro page.
 * FRED (free, 120 calls a minute) for yields, VIX, the dollar, oil and the pound; gold uses the saved
 * GLD history (gold ETF) because FRED no longer publishes a gold price. Cached for 6 hours.
 */
import { SETTINGS } from "@/config/settings";
import { fetchJson, Recorder } from "./http";
import { loadStore } from "../store/load";

export interface MacroSeries {
  /** Matches the start of the Macro item's label, e.g. "US 10-year". */
  match: string;
  points: [string, number][];
  source: string;
}

const FRED: { match: string; series: string; source: string }[] = [
  { match: "US 10-year", series: "DGS10", source: "FRED · 10-year Treasury yield" },
  { match: "VIX", series: "VIXCLS", source: "FRED · VIX close" },
  { match: "Dollar", series: "DTWEXBGS", source: "FRED · broad dollar index (trend)" },
  { match: "Oil", series: "DCOILWTICO", source: "FRED · WTI oil" },
  { match: "GBP/USD", series: "DEXUSUK", source: "FRED · GBP/USD" },
];

const CACHE = 6 * 3600;

async function fredHistory(series: string, key: string, rec: Recorder): Promise<[string, number][] | null> {
  const start = new Date(Date.now() - 370 * 86400_000).toISOString().slice(0, 10);
  const url = `https://api.stlouisfed.org/fred/series/observations?series_id=${series}&api_key=${encodeURIComponent(key)}&file_type=json&observation_start=${start}`;
  const d = await fetchJson<{ observations?: { date: string; value: string }[] }>(url, "fred", rec, `${series} history`, CACHE, SETTINGS.slowTimeoutMs);
  const pts = (d?.observations ?? []).filter((o) => o.value !== "." && Number.isFinite(Number(o.value))).map((o): [string, number] => [o.date, Number(o.value)]);
  return pts.length >= 20 ? pts : null;
}

function sampleSeries(match: string, i: number): MacroSeries {
  const base = [4.2, 16, 104, 75, 2400, 1.27][i] ?? 100;
  const points: [string, number][] = [];
  for (let d = 365; d >= 0; d -= 1) {
    const date = new Date(Date.now() - d * 86400_000);
    if (date.getUTCDay() === 0 || date.getUTCDay() === 6) continue;
    points.push([date.toISOString().slice(0, 10), Math.round(base * (1 + Math.sin((d + i * 40) / 45) * 0.06 + Math.cos(d / 13) * 0.015) * 1000) / 1000]);
  }
  return { match, points, source: "Sample data" };
}

export async function macroHistory(): Promise<MacroSeries[]> {
  const matches = [...FRED.map((f) => f.match), "Gold"];
  if (process.env.SAMPLE_MODE === "true") return matches.map(sampleSeries);
  const key = process.env.FRED_API_KEY?.trim();
  const rec = new Recorder();
  const out: MacroSeries[] = [];
  if (key) {
    const got = await Promise.all(FRED.map((f) => fredHistory(f.series, key, rec).catch(() => null)));
    FRED.forEach((f, i) => got[i] && out.push({ match: f.match, points: got[i]!, source: f.source }));
  }
  const gld = await loadStore()
    .then((s) => s.stats.get("GLD"))
    .catch(() => undefined);
  if (gld?.spark) {
    // Saved history is downsampled for sparklines; good enough for a small 6-month gold trend.
    const days = gld.spark.length;
    out.push({
      match: "Gold",
      points: gld.spark.map((v, i): [string, number] => [new Date(Date.now() - (days - 1 - i) * 4.6 * 86400_000).toISOString().slice(0, 10), v]),
      source: "Saved GLD (gold ETF) · trend",
    });
  }
  return out;
}
