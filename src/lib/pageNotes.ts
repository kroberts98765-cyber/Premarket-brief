/**
 * "What's happening" notes at the top of each top-down page, written by simple rules from the data
 * (no AI). Each function returns 2–4 short plain-English sentences. Never says buy or sell.
 */
import { SETTINGS } from "@/config/settings";
import type { Briefing, DetailItem, EtfRow, EtfSection } from "./types";
import type { Insights } from "./store/load";
import type { MacroSeries } from "./sources/macroHistory";

const f1 = (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(1)}%`;
const share = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const num = (s?: string) => {
  const m = (s ?? "").replace(/,/g, "").match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
};
const find = (items: DetailItem[], p: string) => items.find((i) => i.label.startsWith(p));

/** Change over about a month: absolute and % (from a daily series, oldest first). */
export function monthChange(points: [string, number][] | undefined): { abs: number; pct: number; last: number } | null {
  if (!points || points.length < 15) return null;
  const last = points.at(-1)!;
  const target = new Date(new Date(`${last[0]}T12:00:00Z`).getTime() - 30 * 86400_000).toISOString().slice(0, 10);
  const prev = [...points].reverse().find((p) => p[0] <= target);
  if (!prev) return null;
  return { abs: last[1] - prev[1], pct: prev[1] ? (last[1] / prev[1] - 1) * 100 : 0, last: last[1] };
}

// ---------------- Macro ----------------

/** One line under each Macro number: what the level and its recent move usually mean. */
export function macroMeaning(item: DetailItem, series?: MacroSeries): string {
  const v = num(item.value);
  const m = monthChange(series?.points);
  const t = SETTINGS.macro;
  const l = item.label;
  if (l.startsWith("US 10-year") && v != null) {
    const level = v >= 4.5 ? "High for recent years: a headwind for growth stocks and housing" : v <= 3.5 ? "Low: supportive for growth stocks" : "Middle of its recent range";
    const move = m && Math.abs(m.abs) >= 0.15 ? `; ${m.abs > 0 ? "up" : "down"} ${Math.round(Math.abs(m.abs) * 100)} bp in a month (borrowing costs ${m.abs > 0 ? "rising" : "falling"})` : "";
    return `${level}${move}.`;
  }
  if (l.startsWith("VIX") && v != null) {
    const level = v >= t.vixHigh ? "Nervous market: expect big daily swings" : v >= t.vixElevated ? "Elevated caution" : v < t.vixCalm ? "Calm: investors expect small moves" : "Normal levels of worry";
    const move = m && Math.abs(m.pct) >= 20 ? `; ${m.pct > 0 ? "up" : "down"} ${Math.abs(m.pct).toFixed(0)}% in a month` : "";
    return `${level}${move}.`;
  }
  if (l.startsWith("Dollar")) {
    if (!m) return "Watch for a strong dollar: it weighs on US multinationals and emerging markets.";
    if (m.pct >= 1.5) return `Strengthening (${f1(m.pct)} in a month): a headwind for US multinationals, commodities and emerging markets.`;
    if (m.pct <= -1.5) return `Weakening (${f1(m.pct)} in a month): usually helps commodities and emerging markets.`;
    return `Steady over the past month (${f1(m.pct)}).`; // dollar moves of under 1.5% a month are normal
  }
  if (l.startsWith("Oil")) {
    if (!m) return "Rising oil adds to inflation; falling oil eases it.";
    if (m.pct >= 8) return `Rising fast (${f1(m.pct)} in a month): adds to inflation worries; helps energy stocks.`;
    if (m.pct <= -8) return `Falling (${f1(m.pct)} in a month): eases inflation; hurts energy stocks.`;
    if (Math.abs(m.pct) >= 3) return `${m.pct > 0 ? "Drifting higher" : "Drifting lower"} (${f1(m.pct)} in a month).`;
    return `Fairly stable over the past month (${f1(m.pct)}).`;
  }
  if (l.startsWith("Gold")) {
    if (!m) return "Gold tends to rise when investors want safety or expect lower rates.";
    if (m.pct >= 4) return `Climbing (${f1(m.pct)} recently): investors are buying safety.`;
    if (m.pct <= -4) return `Falling (${f1(m.pct)} recently): less demand for safety.`;
    return `Little changed recently (${f1(m.pct)}).`; // within ±4%
  }
  if (l.startsWith("GBP/USD")) {
    if (!m) return "A stronger pound lowers the £ value of US holdings.";
    if (m.pct >= 1) return `Pound strengthening (${f1(m.pct)} in a month): your US holdings are worth slightly less in pounds.`;
    if (m.pct <= -1) return `Pound weakening (${f1(m.pct)} in a month): your US holdings are worth slightly more in pounds.`;
    return `Pound steady against the dollar (${f1(m.pct)} in a month).`;
  }
  return "";
}

export function macroNote(brief: Briefing, series: MacroSeries[] = []): string[] {
  const items = brief.macro.items;
  const s = (p: string) => series.find((x) => x.match.startsWith(p) || p.startsWith(x.match));
  const out: string[] = [`Overall: ${brief.macro.headline.charAt(0).toLowerCase()}${brief.macro.headline.slice(1)}.`];
  const y = find(items, "US 10-year");
  const ym = monthChange(s("US 10-year")?.points);
  if (y) out.push(`The US 10-year yield is ${y.value}${y.note ? ` (${y.note} today)` : ""}${ym && Math.abs(ym.abs) >= 0.1 ? `, ${ym.abs > 0 ? "up" : "down"} ${Math.round(Math.abs(ym.abs) * 100)} bp over the month` : ""}. ${ym && ym.abs > 0.1 ? "Rising yields tend to weigh on growth and tech shares." : ym && ym.abs < -0.1 ? "Falling yields usually help growth and tech shares." : ""}`.trim());
  const vix = find(items, "VIX");
  const vv = num(vix?.value);
  if (vix && vv != null)
    out.push(`The fear gauge (VIX) is ${vix.value}: ${vv >= SETTINGS.macro.vixHigh ? "markets are nervous" : vv >= SETTINGS.macro.vixElevated ? "some caution" : vv < SETTINGS.macro.vixCalm ? "markets are calm" : "normal levels of worry"}.`);
  const gbp = find(items, "GBP/USD");
  const gm = monthChange(s("GBP/USD")?.points);
  if (gbp && gm && Math.abs(gm.pct) >= 1) out.push(`For a UK investor: the pound is ${gm.pct > 0 ? "up" : "down"} ${Math.abs(gm.pct).toFixed(1)}% against the dollar this month, which ${gm.pct > 0 ? "trims" : "adds to"} the £ value of US holdings.`);
  return out;
}

// ---------------- Markets ----------------

export function marketsNote(brief: Briefing, ins: Insights | null): string[] {
  const out: string[] = [];
  const spx = find(brief.markets.items, "S&P");
  const ftse = find(brief.markets.items, "FTSE");
  if (spx || ftse) out.push(`In the latest session the S&P 500 moved ${spx?.note ?? "n/a"} and the FTSE 100 ${ftse?.note ?? "n/a"}.`);
  const b = ins?.breadth;
  if (b && b.total) {
    const upShare = share(b.up, b.total);
    out.push(
      `${upShare}% of S&P 500 stocks rose (${b.up} up, ${b.down} down): ${upShare >= 65 ? "a broad rally, most stocks joined in" : upShare <= 35 ? "a broad sell-off" : spx && (num(spx.note) ?? 0) > 0 && upShare < 50 ? "the index rose but most stocks didn't, so a few big names did the lifting" : "a mixed day underneath the index"}.`,
    );
    if (b.withAverages) {
      const a200 = share(b.above200, b.withAverages);
      out.push(`${a200}% of stocks are above their 200-day average: ${a200 >= 60 ? "the long-term trend is healthy across the market" : a200 <= 40 ? "most stocks are in long-term downtrends" : "only about half the market is in a long-term uptrend"}. ${b.nearHighs} are near 52-week highs and ${b.nearLows} near lows.`);
    }
  }
  const m = ins?.movers;
  if (m?.up[0] && m.down[0]) out.push(`Biggest moves: ${m.up[0].name} ${f1(m.up[0].changePct)} and ${m.down[0].name} ${f1(m.down[0].changePct)}.`);
  if (!out.length) out.push(brief.markets.headline);
  return out;
}

// ---------------- Sectors ----------------

const short = (s: string) => s.replace("Information Technology", "Technology").replace("Communication Services", "Communication");

export function sectorsNote(brief: Briefing, ins: Insights | null): string[] {
  const out: string[] = [];
  const today = brief.markets.sectors ?? [];
  if (today.length >= 2) {
    // Same rule as the header and Market mood: moves smaller than ±0.15% count as flat.
    const flat = SETTINGS.markets.flatPct;
    const up = today.filter((s) => s.changePct >= flat).length;
    const down = today.filter((s) => s.changePct <= -flat).length;
    out.push(`${up} of ${today.length} sectors rose today and ${down} fell (the rest were flat); ${today[0].name} led (${f1(today[0].changePct)}) and ${today.at(-1)!.name} lagged (${f1(today.at(-1)!.changePct)}).`);
    const cyc = new Set<string>(SETTINGS.sectors.filter((s) => s.group === "cyclical").map((s) => s.symbol));
    const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
    const c = avg(today.filter((s) => cyc.has(s.symbol)).map((s) => s.changePct));
    const d = avg(today.filter((s) => !cyc.has(s.symbol)).map((s) => s.changePct));
    if (Math.abs(c - d) >= 0.3) out.push(c > d ? "Growth-sensitive (cyclical) sectors beat the defensive ones: investors were taking risk." : "Defensive sectors (utilities, staples, health care) held up better: investors were cautious.");
  }
  const rows = (ins?.sectors ?? []).filter((r) => r.ret3m != null);
  if (rows.length >= 3) {
    const by3 = [...rows].sort((a, b) => b.ret3m! - a.ret3m!);
    out.push(`Over 3 months ${short(by3[0].sector)} leads (${f1(by3[0].ret3m!)}) and ${short(by3.at(-1)!.sector)} trails (${f1(by3.at(-1)!.ret3m!)}).`);
    const leader = by3[0];
    if (leader.ret1w != null && leader.ret1w < -1) out.push(`But the 3-month leader, ${short(leader.sector)}, fell ${f1(leader.ret1w)} this week: watch for a change in leadership.`);
  }
  return out.length ? out : ["Sector data isn't available right now."];
}

// ---------------- ETFs & Indices ----------------

function trendCounts(rows: EtfRow[]) {
  const live = rows.filter((r) => r.available && r.trend !== "n/a");
  return { n: live.length, up: live.filter((r) => r.trend === "Uptrend").length, down: live.filter((r) => r.trend === "Downtrend").length };
}

/** The ETFs on the ETFs page (not indices or sector ETFs), each once. */
export function pageEtfs(etfs: EtfSection | null): EtfRow[] {
  const rows = (etfs?.groups ?? []).filter((g) => g.id !== "indices" && g.id !== "sectors").flatMap((g) => g.rows).filter((r) => r.available);
  return rows.filter((r, i) => rows.findIndex((x) => x.symbol === r.symbol) === i);
}

export function etfsHeadline(etfs: EtfSection | null): string | undefined {
  if (!etfs) return undefined;
  const c = trendCounts(pageEtfs(etfs));
  return c.n ? `${c.up} of ${c.n} ETFs in an uptrend${c.down ? `, ${c.down} in a downtrend` : ""}` : "No ETF data yet";
}

export function etfsNote(etfs: EtfSection | null): string[] {
  if (!etfs) return ["Loading ETFs…"];
  const rows = pageEtfs(etfs);
  const out: string[] = [];
  const c = trendCounts(rows);
  if (c.n) out.push(`${c.up} of ${c.n} ETFs are in an uptrend and ${c.down} in a downtrend.`);
  const by1m = rows.filter((r) => r.ret1m != null).sort((a, b) => b.ret1m! - a.ret1m!);
  if (by1m.length >= 2) out.push(`Past month: ${by1m[0].name} did best (${f1(by1m[0].ret1m!)}), ${by1m.at(-1)!.name} worst (${f1(by1m.at(-1)!.ret1m!)}).`);
  const get = (s: string) => rows.find((r) => r.symbol === s);
  const spy = get("SPY");
  const tlt = get("TLT");
  if (spy?.ret3m != null && tlt?.ret3m != null) out.push(`Over 3 months shares (S&P 500 ${f1(spy.ret3m)}) ${spy.ret3m > tlt.ret3m ? "beat" : "lagged"} long-term bonds (${f1(tlt.ret3m)}).`);
  const gld = get("GLD");
  if (gld?.ret1y != null && Math.abs(gld.ret1y) >= 10) out.push(`Gold is ${gld.ret1y > 0 ? "up" : "down"} ${Math.abs(gld.ret1y).toFixed(0)}% over a year.`);
  return out.length ? out : ["ETF data isn't available right now."];
}

export function indicesNote(etfs: EtfSection | null): string[] {
  if (!etfs) return ["Loading indices…"];
  const rows = etfs.groups.find((g) => g.id === "indices")?.rows.filter((r) => r.available) ?? [];
  const out: string[] = [];
  const c = trendCounts(rows);
  if (c.n) out.push(`${c.up} of ${c.n} indices are in an uptrend (above both their 50- and 200-day averages)${c.down ? ` and ${c.down} in a downtrend` : ""}.`);
  const highs = rows.filter((r) => r.fromHighPct != null && r.fromHighPct > -2).map((r) => r.name);
  if (highs.length) out.push(`At or near a 52-week high: ${highs.join(", ")}.`);
  const weak = rows.filter((r) => r.fromHighPct != null && r.fromHighPct <= -10).map((r) => `${r.name} (${Math.abs(r.fromHighPct!).toFixed(0)}% below)`);
  if (weak.length) out.push(`Well below their highs: ${weak.join(", ")}.`);
  const spx = rows.find((r) => r.symbol === "^GSPC");
  if (spx?.vs200 != null) out.push(`The S&P 500 is ${Math.abs(spx.vs200).toFixed(1)}% ${spx.vs200 >= 0 ? "above" : "below"} its 200-day average.`);
  return out.length ? out : ["Index data isn't available right now."];
}
