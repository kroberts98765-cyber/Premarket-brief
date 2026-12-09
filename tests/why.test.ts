import { describe, expect, it } from "vitest";
import { explainMove, newsKind, type MoveInput } from "@/lib/whyMoved";
import { aboutCompany, pickHeadlines, shortName } from "@/lib/whyBuild";

const base: MoveInput = { symbol: "ACME", name: "Acme Corp", sector: "Industrials", changePct: -6, sectorEtf: { symbol: "XLI", changePct: -0.4 }, marketPct: -0.2, news: [] };
const item = (headline: string) => ({ headline, source: "Wire", datetime: "2026-12-09T10:00:00Z", tags: [] });

describe("Why did it move?", () => {
  it("results come first, and a beat followed by a fall is called out", () => {
    const r = explainMove({ ...base, results: { date: "2026-12-08", verdict: "beat", summary: "EPS $1.62 vs $1.41 est." }, news: [item("Acme upgraded")] });
    expect(r.confidence).toBe("possible");
    expect(r.reason).toMatch(/beat expectations, but the shares fell/);
    expect(r.points[0]).toBe("EPS $1.62 vs $1.41 est.");
    expect(explainMove({ ...base, changePct: 6, results: { date: "2026-12-08", verdict: "beat", summary: "x" } })).toMatchObject({ confidence: "clear", reason: "Results beat expectations" });
  });

  it("then news, by kind (deals before analysts before outlook)", () => {
    const r = explainMove({ ...base, news: [item("Acme cuts guidance for 2027"), item("Acme downgraded to Sell at Big Bank")] });
    expect(r).toMatchObject({ confidence: "possible", reason: "Analyst rating change", keyHeadline: "Acme downgraded to Sell at Big Bank" });
    expect(newsKind("Acme to acquire Widgets in $2bn deal")).toBe("Takeover or deal news");
    expect(newsKind("What to watch this week")).toBeNull();
    expect(newsKind("Acme jumps after upgrade to Buy")).toBe("Analyst rating change");
  });

  it("then its sector, then the market, otherwise no clear reason", () => {
    expect(explainMove({ ...base, changePct: -3, sectorEtf: { symbol: "XLI", changePct: -2.5 } }).reason).toMatch(/Moved with its sector/);
    expect(explainMove({ ...base, changePct: -2.2, sectorEtf: null, marketPct: -1.8 }).reason).toMatch(/whole market/);
    const none = explainMove(base);
    expect(none.confidence).toBe("unclear");
    expect(none.points[0]).toMatch(/did worse by 5.6 points/);
  });

  it("keeps only headlines that name the company", () => {
    expect(shortName("Alphabet Inc. (Class A)")).toBe("Alphabet");
    expect(aboutCompany("Alphabet shares climb", "GOOGL", "Alphabet Inc. (Class A)")).toBe(true);
    expect(aboutCompany("Stocks to watch: Nvidia, Tesla", "GOOGL", "Alphabet Inc.")).toBe(false);
    const now = new Date("2026-12-09T12:00:00Z");
    const t = Math.floor(now.getTime() / 1000);
    const picked = pickHeadlines(
      [
        { headline: "Markets round-up for today", source: "A", datetime: t - 100 },
        { headline: "Acme wins big Army contract", source: "B", datetime: t - 200 },
        { headline: "Acme wins big Army contract!", source: "C", datetime: t - 300 },
        { headline: "Acme old news from last month", source: "D", datetime: t - 30 * 86400 },
      ],
      "ACME",
      "Acme Corp",
      now,
    );
    expect(picked.map((p) => p.headline)).toEqual(["Acme wins big Army contract"]);
    expect(picked[0].tags).toEqual(["New contract or partnership"]);
  });
});
