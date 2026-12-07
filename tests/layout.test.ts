import { describe, expect, it } from "vitest";
import { cssVars, scaleFor, scaleFromColour, THEMES, themeBootScript } from "@/config/themes";
import { eventWeek, greeting, moodCounts } from "@/components/Widgets";
import { sampleBriefing } from "@/lib/sampleData";

describe("Colour themes", () => {
  it("has the five presets and falls back to Wine", () => {
    expect(THEMES.map((t) => t.id)).toEqual(["wine", "emerald", "ocean", "violet", "graphite"]);
    expect(scaleFor({ id: "nope" })).toEqual(THEMES[0].scale);
  });
  it("builds a light-to-dark scale from your own colour, keeping its hue", () => {
    const s = scaleFromColour("#ff8800");
    const l = (hex: string) => parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16);
    expect(l(s["200"])).toBeGreaterThan(l(s["500"]));
    expect(l(s["500"])).toBeGreaterThan(l(s["900"]));
    expect(parseInt(s["400"].slice(1, 3), 16)).toBeGreaterThan(parseInt(s["400"].slice(5, 7), 16)); // still orange: red > blue
    expect(scaleFor({ id: "custom", colour: "#ff8800" })).toEqual(s);
    expect(scaleFor({ id: "custom", colour: "javascript:alert(1)" })).toEqual(THEMES[0].scale);
  });
  it("produces CSS variables and a safe start-up script", () => {
    expect(cssVars(THEMES[0].scale)["--accent-500"]).toBe("92 17 35");
    const js = themeBootScript();
    expect(js).toContain("localStorage");
    expect(js).not.toContain("</script");
  });
});

describe("Widgets", () => {
  it("counts sectors up, flat and down", () => {
    expect(moodCounts([{ symbol: "A", name: "A", changePct: 1 }, { symbol: "B", name: "B", changePct: 0.1 }, { symbol: "C", name: "C", changePct: -0.5 }])).toEqual({ up: 1, flat: 1, down: 1, total: 3 });
  });
  it("weights the next 7 days' events by impact and labels each day's load", () => {
    const b = sampleBriefing(new Date("2026-12-07T08:00:00Z"));
    const w = eventWeek(b, "2026-12-07");
    expect(w.days).toHaveLength(7);
    expect(w.cells).toHaveLength(3);
    expect(w.totals[1]).toBeGreaterThanOrEqual(3); // CPI tomorrow is High impact
    expect(["High", "Medium", "Low"]).toContain(w.load[0]);
  });
  it("greets by UK time", () => {
    expect(greeting(new Date("2026-12-07T08:00:00Z"))).toBe("Good morning");
    expect(greeting(new Date("2026-12-07T19:00:00Z"))).toBe("Good evening");
  });
});
