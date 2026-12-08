import { afterEach, describe, expect, it, vi } from "vitest";
import { FEATURES, featuresFor, hasFeature } from "@/config/features";
import { buildUniverse, universeSummary } from "@/lib/universe";
import { classify, runCoverage, summariseNeeds, PROBES } from "@/lib/sources/coverage";
import { BUILT_IN_OWNER, getCurrentUser } from "@/lib/users";
import { cleanSupabaseUrl, dbReason, resetDbForTests } from "@/lib/db/client";
import { readFileSync } from "node:fs";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  resetDbForTests();
});

describe("Feature flags", () => {
  it("pro gets everything that exists; free gets the core set; AI summaries are off for everyone", () => {
    expect(hasFeature("pro", "thesisJournal")).toBe(true);
    expect(hasFeature("free", "thesisJournal")).toBe(false);
    expect(hasFeature("free", "dailyBriefing")).toBe(true);
    expect(hasFeature("pro", "aiSummaries")).toBe(false);
    expect(featuresFor("pro").length).toBe(Object.keys(FEATURES).length - 1);
  });
});

describe("Ticker universe", () => {
  const u = buildUniverse();
  it("has the S&P 500 and top US ETFs, no duplicates, and UK listings switched off", () => {
    const s = universeSummary(u);
    expect(s.usStocks).toBeGreaterThan(490);
    expect(s.ukStocks + s.ukEtfs).toBe(0);
    expect(s.usEtfs).toBeGreaterThan(60);
    expect(new Set(u.map((i) => i.symbol)).size).toBe(u.length);
  });
  it("loads the largest companies and core ETFs first", () => {
    const first = u.slice(0, 25).map((i) => i.symbol);
    expect(first).toContain("AAPL");
    expect(first).toContain("NVDA");
    expect(first).toContain("SPY");
    expect(u.at(-1)!.priority).toBeGreaterThanOrEqual(50);
  });
  it("every stock has a standard sector and every symbol looks valid", () => {
    const sectors = new Set(["Communication Services", "Consumer Discretionary", "Consumer Staples", "Energy", "Financials", "Health Care", "Industrials", "Information Technology", "Materials", "Real Estate", "Utilities"]);
    for (const i of u) {
      expect(i.symbol).toMatch(/^[A-Z0-9][A-Z0-9.\-]{0,9}$/);
      if (i.kind === "stock") expect(sectors.has(i.sector!)).toBe(true);
    }
  });
});

describe("Coverage check", () => {
  it("reads the different ways providers say 'not on your plan'", () => {
    const ok = () => true;
    expect(classify(403, {}, ok).status).toBe("not_on_plan");
    expect(classify(402, "Premium endpoint", ok).status).toBe("not_on_plan");
    expect(classify(200, { error: "You don't have access to this resource." }, ok).status).toBe("not_on_plan");
    expect(classify(200, { "Error Message": "Exclusive Endpoint: upgrade your plan" }, ok).status).toBe("not_on_plan");
    expect(classify(401, {}, ok).detail).toBe("key rejected");
    expect(classify(200, { c: 0 }, (b) => (b as { c: number }).c > 0).status).toBe("no_data");
    expect(classify(200, { c: 5 }, (b) => (b as { c: number }).c > 0).status).toBe("ok");
  });

  it("summarises which needs are covered and by whom, without leaking keys", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      const u = new URL(url);
      if (u.hostname === "finnhub.io") {
        if (u.pathname.endsWith("/quote")) return new Response(JSON.stringify(u.searchParams.get("symbol") === "VOD.L" ? { c: 0 } : { c: 100 }));
        if (u.pathname.includes("/etf/") || u.pathname.endsWith("/candle") || u.pathname.endsWith("financials-reported")) return new Response(JSON.stringify({ error: "You don't have access to this resource." }), { status: 403 });
        if (u.pathname.endsWith("/metric")) return new Response(JSON.stringify({ metric: u.searchParams.get("symbol") === "AAPL" ? { "52WeekHigh": 200 } : {} }));
        if (u.pathname.endsWith("/profile2")) return new Response(JSON.stringify(u.searchParams.get("symbol") === "AAPL" ? { name: "Apple" } : {}));
        return new Response(JSON.stringify([{ x: 1 }]));
      }
      if (u.hostname === "financialmodelingprep.com") {
        if (u.searchParams.get("symbol") === "VOD.L" || u.pathname.includes("etf") || u.pathname.includes("batch")) return new Response("Premium", { status: 402 });
        if (u.pathname.includes("historical")) return new Response(JSON.stringify(Array.from({ length: 30 }, () => ({ price: 1 }))));
        return new Response(JSON.stringify([{ price: 100, marketCap: 1e12 }]));
      }
      return new Response(JSON.stringify({ observations: [{ value: "4.2" }] }));
    }));
    const r = await runCoverage({ finnhub: "SECRET1", fmp: "SECRET2", fred: "SECRET3" });
    expect(r.probes).toHaveLength(PROBES.length);
    const need = (n: string) => r.needs.find((x) => x.need === n)!;
    expect(need("US stock & ETF prices")).toMatchObject({ covered: true, by: ["Finnhub", "FMP"] });
    expect(need("UK stock prices").covered).toBe(false);
    expect(need("ETF holdings").covered).toBe(false);
    expect(need("Daily price history (US)")).toMatchObject({ covered: true, by: ["FMP"] });
    expect(JSON.stringify(r)).not.toMatch(/SECRET/);
  });

  it("marks everything 'no key' when keys are missing, without calling anyone", async () => {
    const spy = vi.fn();
    vi.stubGlobal("fetch", spy);
    const r = await runCoverage({});
    expect(r.probes.every((p) => p.status === "no_key")).toBe(true);
    expect(summariseNeeds(r.probes).every((n) => !n.covered)).toBe(true);
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("Current user", () => {
  it("falls back to a built-in Pro owner when the database isn't set up", async () => {
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_SECRET_KEY", "");
    const { user, problem } = await getCurrentUser();
    expect(user).toEqual(BUILT_IN_OWNER);
    expect(user.plan).toBe("pro");
    expect(problem).toMatch(/not connected/);
  });
});

describe("Database schema file", () => {
  const sql = readFileSync("supabase/schema.sql", "utf8");
  it("creates users with a plan, per-user tables keyed by user id, and locks every table", () => {
    expect(sql).toMatch(/plan\s+text not null default 'free' check \(plan in \('free', 'pro'\)\)/);
    expect(sql).toMatch(/insert into public\.users \(name, plan, is_owner\)/);
    for (const t of ["watchlist_items", "journal_entries", "user_settings"]) expect(sql).toMatch(new RegExp(`${t}[\\s\\S]*?user_id\\s+uuid not null references public\\.users|${t} \\(\\s*user_id\\s+uuid primary key references public\\.users`));
    const tables = [...sql.matchAll(/create table if not exists public\.(\w+)/g)].map((m) => m[1]);
    for (const t of tables) expect(sql).toContain(`alter table public.${t}`);
  });
});

describe("Supabase address", () => {
  it("keeps only https://xxxx.supabase.co, whatever was pasted", () => {
    expect(cleanSupabaseUrl("https://abcd.supabase.co/rest/v1/")).toBe("https://abcd.supabase.co");
    expect(cleanSupabaseUrl(" https://abcd.supabase.co/ ")).toBe("https://abcd.supabase.co");
    expect(cleanSupabaseUrl("abcd.supabase.co")).toBe("https://abcd.supabase.co");
    expect(cleanSupabaseUrl('"https://abcd.supabase.co"')).toBe("https://abcd.supabase.co");
    expect(cleanSupabaseUrl("")).toBeUndefined();
    expect(dbReason({ message: "Invalid path specified in request URL" })).toMatch(/SUPABASE_URL/);
  });
});

describe("Morning GitHub job's secret", () => {
  it("only opens the loader addresses, and only with the right secret", async () => {
    const { isRobotRequest } = await import("@/lib/auth");
    const secret = "a-long-random-secret-phrase-123";
    expect(isRobotRequest("/api/ingest/batch", `Bearer ${secret}`, secret)).toBe(true);
    expect(isRobotRequest("/api/ingest/refresh", `Bearer ${secret}`, secret)).toBe(true);
    expect(isRobotRequest("/api/ingest/batch", "Bearer wrong-secret-of-some-length", secret)).toBe(false);
    expect(isRobotRequest("/api/settings", `Bearer ${secret}`, secret)).toBe(false);
    expect(isRobotRequest("/", `Bearer ${secret}`, secret)).toBe(false);
    expect(isRobotRequest("/api/ingest/batch", null, secret)).toBe(false);
    // Off when no secret (or a short one) is set in Vercel
    expect(isRobotRequest("/api/ingest/batch", "Bearer ", undefined)).toBe(false);
    expect(isRobotRequest("/api/ingest/batch", "Bearer short", "short")).toBe(false);
  });
});
