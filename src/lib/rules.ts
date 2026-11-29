/**
 * Simple, readable rules that turn numbers into headlines. No AI.
 * Thresholds live in src/config/settings.ts.
 */
import { SETTINGS } from "@/config/settings";
import type { DetailItem, Section, SectorPerf, Tone } from "./types";
import { INSTRUMENTS, type InstrumentKey, type MarketSnapshot } from "./market";
import type { Quote } from "./sources/quotes";

const M = SETTINGS.macro;
const K = SETTINGS.markets;

const signed = (n: number, digits = 1) => `${n >= 0 ? "+" : ""}${n.toFixed(digits)}`;
const pct = (n: number) => `${signed(n)}%`;

const PROVIDER_NAME = { finnhub: "Finnhub", fmp: "FMP", fred: "FRED" } as const;

function shortDate(iso?: string) {
  if (!iso) return "";
  const d = new Date(`${iso}T12:00:00Z`);
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(d);
}

function formatValue(key: InstrumentKey, q: Quote): string {
  if (q.via) return `${q.proxySymbol ? `${q.proxySymbol} ` : ""}$${q.price.toFixed(2)}`; // ETF stand-in: label its own price
  switch (key) {
    case "us10y":
      return `${q.price.toFixed(2)}%`;
    case "gbpusd":
      return q.price.toFixed(4);
    case "oil":
    case "gold":
      return `$${q.price.toLocaleString("en-GB", { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`;
    case "vix":
    case "dxy":
      return q.price.toFixed(2);
    default:
      return q.price.toLocaleString("en-GB", { maximumFractionDigits: 0 });
  }
}

/** Change in the units traders expect. Yield change in basis points: FRED gives yield in %, so 0.05 = 5 bp. */
export function changeText(key: InstrumentKey, q: Quote): string {
  const inst = INSTRUMENTS.find((i) => i.key === key)!;
  if (inst.changeAs === "bp") return `${signed(q.change * 100, 0)} bp`;
  if (inst.changeAs === "pts") return signed(q.change, 2);
  // Currencies move in small steps, so show two decimals (e.g. -0.03%).
  if (key === "gbpusd" || (key === "dxy" && !q.via)) return `${signed(q.changePct, 2)}%`;
  return pct(q.changePct);
}

function sourceText(key: InstrumentKey, q: Quote): string {
  const parts: string[] = [PROVIDER_NAME[q.provider]];
  if (q.via) parts.push(q.via);
  if (key === "dxy" && q.provider === "fred") parts.push("broad dollar");
  if (q.provider === "fred" || key === "us10y") parts.push(`close ${shortDate(q.asOf)}`);
  else if (q.provider === "fmp") parts.push("delayed");
  else parts.push("last US price");
  return parts.join(" · ");
}

/** "Up" is good for stocks, bad for yields/dollar/VIX from a risk point of view. */
const RISK_INVERSE: InstrumentKey[] = ["us10y", "dxy", "vix"];

export function toItem(key: InstrumentKey, q: Quote | undefined): DetailItem {
  const inst = INSTRUMENTS.find((i) => i.key === key)!;
  if (!q) return { label: inst.label, value: "n/a", note: "unavailable", tone: "neutral" };
  const up = q.change > 0;
  const flat = q.change === 0;
  const inverse = RISK_INVERSE.includes(key);
  const tone: Tone = flat || ["oil", "gold", "gbpusd"].includes(key) ? "neutral" : up !== inverse ? "positive" : "negative";
  return { label: inst.label, value: formatValue(key, q), note: changeText(key, q), tone, source: sourceText(key, q) };
}

// ---------------- MACRO ----------------

export function buildMacro(snap: MarketSnapshot): Section | null {
  const { us10y, dxy, vix, oil, gold, gbpusd } = snap.quotes;
  if (!us10y && !dxy && !vix) return null;

  let risk = 0;
  const parts: string[] = [];

  if (us10y) {
    const bp = us10y.change * 100;
    if (bp >= M.yieldMoveBp) { parts.push("Yields rising"); risk--; }
    else if (bp <= -M.yieldMoveBp) { parts.push("Yields falling"); risk++; }
    else parts.push("Yields steady");
  }
  if (dxy) {
    if (dxy.changePct >= M.dollarMovePct) { parts.push("dollar strong"); risk--; }
    else if (dxy.changePct <= -M.dollarMovePct) { parts.push("dollar weak"); risk++; }
    else parts.push("dollar flat");
  }
  if (vix) {
    if (vix.price >= M.vixElevated || vix.change >= M.vixMovePts) risk--;
    else if (vix.change <= -M.vixMovePts) risk++;
    if (parts.length < 2) parts.push(vix.change >= M.vixMovePts ? "fear rising" : vix.change <= -M.vixMovePts ? "fear easing" : "VIX steady");
  }

  const tone: Tone = risk <= -2 ? "negative" : risk >= 2 ? "positive" : risk === 0 ? "neutral" : "mixed";
  const toneText = risk <= -2 ? "risk-off tone" : risk >= 2 ? "risk-on tone" : risk === -1 ? "cautious tone" : risk === 1 ? "constructive tone" : "mixed tone";
  const first = parts.join(", ");
  const headline = `${first.charAt(0).toUpperCase()}${first.slice(1)}: ${toneText}`;

  const notes: string[] = [];
  if (vix) {
    if (vix.price >= M.vixHigh) notes.push(`VIX at ${vix.price.toFixed(1)}: markets are nervous, expect bigger swings.`);
    else if (vix.price >= M.vixElevated) notes.push(`VIX at ${vix.price.toFixed(1)}: elevated caution.`);
    else if (vix.price < M.vixCalm) notes.push(`VIX at ${vix.price.toFixed(1)}: calm conditions.`);
  }
  if (us10y && dxy && us10y.change * 100 >= M.yieldMoveBp && dxy.changePct >= M.dollarMovePct)
    notes.push("Rising yields plus a firm dollar usually weigh on growth and tech stocks.");
  if (oil && Math.abs(oil.changePct) >= M.oilMovePct)
    notes.push(oil.changePct > 0
      ? `Oil ${pct(oil.changePct)}: watch energy stocks and inflation worries.`
      : `Oil ${pct(oil.changePct)}: relief on inflation, pressure on energy stocks.`);
  if (gold && gold.changePct >= M.goldMovePct) notes.push(`Gold ${pct(gold.changePct)}: some safe-haven demand.`);
  if (gbpusd && Math.abs(gbpusd.changePct) >= M.gbpMovePct)
    notes.push(gbpusd.changePct < 0
      ? "Sterling weaker vs the dollar: tends to help FTSE 100 exporters."
      : "Sterling stronger vs the dollar: can weigh on FTSE 100 exporters.");

  const keys: InstrumentKey[] = ["us10y", "dxy", "vix", "oil", "gold", "gbpusd"];
  return { headline, tone, items: keys.map((k) => toItem(k, snap.quotes[k])), notes };
}

// ---------------- MARKETS & SECTORS ----------------

function moveWord(changePct: number) {
  if (changePct >= K.flatPct) return "up";
  if (changePct <= -K.flatPct) return "down";
  return "flat";
}

export function buildMarkets(snap: MarketSnapshot): Section | null {
  const { spx, ndx, dji, ftse } = snap.quotes;
  const sectors = snap.sectors;
  if (!spx && !ndx && !dji && !ftse && sectors.length === 0) return null;

  const parts: string[] = [];
  const us = spx ?? ndx ?? dji;
  if (us) {
    const name = spx ? "S&P" : ndx ? "Nasdaq" : "Dow";
    const w = moveWord(us.changePct);
    parts.push(w === "flat" ? `US stocks flat (${name} ${pct(us.changePct)})` : `US stocks ${w} (${name} ${pct(us.changePct)})`);
  }
  if (ftse) parts.push(`FTSE ${moveWord(ftse.changePct)}`);

  let sectorPart = "";
  let rotation: "cyclical" | "defensive" | null = null;
  if (sectors.length >= 2) {
    const best = sectors[0];
    const worst = sectors[sectors.length - 1];
    sectorPart = `${short(best.name)} leading, ${short(worst.name)} lagging`;
    const top3 = sectors.slice(0, 3).map((s) => SETTINGS.sectors.find((x) => x.symbol === s.symbol)?.group);
    const defensive = top3.filter((g) => g === "defensive").length;
    rotation = defensive >= 2 ? "defensive" : defensive === 0 ? "cyclical" : null;
  }

  const headline = [parts.join(", "), sectorPart].filter(Boolean).join("; ") || "Market data unavailable";

  let tone: Tone = "mixed";
  if (us) {
    const w = moveWord(us.changePct);
    if (w === "up" && rotation !== "defensive") tone = "positive";
    else if (w === "down" && rotation !== "cyclical") tone = "negative";
    else if (w === "flat" && !rotation) tone = "neutral";
  }

  const notes: string[] = [];
  if (rotation === "defensive") notes.push("Defensive sectors (utilities, staples, health care, property) are leading: investors are playing safe.");
  if (rotation === "cyclical") notes.push("Cyclical sectors are leading: a sign of risk appetite.");
  if (ndx && dji && Math.abs(ndx.changePct - dji.changePct) >= K.divergencePct)
    notes.push(ndx.changePct > dji.changePct ? "Nasdaq beating the Dow: growth and tech favoured." : "Dow beating the Nasdaq: value and defensive names favoured.");
  if (spx && ftse && Math.abs(spx.changePct - ftse.changePct) >= K.divergencePct)
    notes.push(ftse.changePct > spx.changePct ? "UK outperforming the US." : "US outperforming the UK.");
  notes.push("US figures are from the latest US session (US cash market opens 14:30 UK).");

  const keys: InstrumentKey[] = ["spx", "ndx", "dji", "ftse"];
  return { headline, tone, items: keys.map((k) => toItem(k, snap.quotes[k])), notes, sectors };
}

function short(name: string) {
  const map: Record<string, string> = {
    Technology: "Tech",
    Communication: "Comms",
    "Consumer Discretionary": "Discretionary",
    "Consumer Staples": "Staples",
    "Health Care": "Health care",
    "Real Estate": "Property",
  };
  return map[name] ?? name;
}
