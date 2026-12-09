/** Server side of the Shortlist page: saved screener rows + upcoming results dates (1 cached Finnhub call). */
import { buildScreener } from "@/lib/screenerBuild";
import { buildSectors, SHORTLIST, type SectorShortlist } from "@/lib/shortlist";
import { finnhubEarnings } from "@/lib/sources/calendar";
import { Recorder } from "@/lib/sources/http";
import { readKeys } from "@/lib/system";

export interface ShortlistData {
  ok: boolean;
  problem?: string;
  sample?: boolean;
  asOf?: string | null;
  sectors: SectorShortlist[];
  /** False when results dates couldn't be fetched (so "results due" flags may be missing). */
  earningsKnown: boolean;
}

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

export async function buildShortlist(now = new Date()): Promise<ShortlistData> {
  const screen = await buildScreener(now.getTime());
  if (!screen.ok) return { ok: false, problem: screen.problem, sectors: [], earningsKnown: false };
  const today = isoDay(now);
  const end = isoDay(new Date(now.getTime() + SHORTLIST.earningsDays * 86400_000));
  const earnings = new Map<string, string>();
  let earningsKnown = false;
  if (screen.sample) {
    // Sample mode: pretend a few big names report soon so the flag can be seen.
    ["AAPL", "MSFT", "JPM", "XOM", "UNH"].forEach((s, i) => earnings.set(s, isoDay(new Date(now.getTime() + (3 + i * 2) * 86400_000))));
    earningsKnown = true;
  } else {
    const key = readKeys().finnhub;
    const raw = key ? await finnhubEarnings(key, today, end, new Recorder()).catch(() => null) : null;
    if (raw) {
      earningsKnown = true;
      for (const e of raw) if (e.symbol && e.date && (!earnings.has(e.symbol) || e.date < earnings.get(e.symbol)!)) earnings.set(e.symbol, e.date);
    }
  }
  return { ok: true, sample: screen.sample, asOf: screen.asOf, sectors: buildSectors(screen.rows, earnings, today), earningsKnown };
}
