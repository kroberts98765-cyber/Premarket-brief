"use client";

import { useCallback, useEffect, useState } from "react";
import type { CoverageReport, ProbeStatus } from "@/lib/sources/coverage";
import { PLANS, type Plan } from "@/config/features";
import { glass } from "@/lib/theme";
import IngestPanel from "./IngestPanel";
import DataSources from "./DataSources";
import { useBrief } from "./BriefProvider";

interface Status {
  database: { configured: boolean; connected: boolean; tablesOk: boolean; problem?: string };
  user: { name: string; plan: Plan; source: "database" | "built-in"; problem?: string; features: string[] };
  keys: { finnhub: boolean; fmp: boolean; fred: boolean };
  universe: { version: string; bundled: { total: number; usStocks: number; ukStocks: number; usEtfs: number; ukEtfs: number }; inDatabase: number };
  lastCoverage: CoverageReport | null;
}

function Dot({ ok, warn }: { ok: boolean; warn?: boolean }) {
  return <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${ok ? "bg-sea-400" : warn ? "bg-copper-400" : "bg-wine-400"}`} aria-hidden />;
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className={`mt-4 rounded-3xl p-4 sm:p-5 ${glass}`}>
      <h2 className="mb-3 text-sm font-medium text-slate-200">{title}</h2>
      {children}
    </section>
  );
}

const probeLabel: Record<ProbeStatus, string> = {
  ok: "Works",
  not_on_plan: "Not on free plan",
  no_data: "No data",
  no_key: "No key",
  error: "Error",
};

export default function SystemPanel() {
  const { brief } = useBrief();
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState<"sync" | "coverage" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [coverage, setCoverage] = useState<CoverageReport | null>(null);
  const [showProbes, setShowProbes] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/system/status", { cache: "no-store" });
    if (res.status === 401) {
      window.location.href = "/login";
      return;
    }
    const s = (await res.json()) as Status;
    setStatus(s);
    setCoverage((c) => c ?? s.lastCoverage);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const sync = async () => {
    setBusy("sync");
    setMessage(null);
    try {
      const r = await (await fetch("/api/system/sync-universe", { method: "POST" })).json();
      setMessage(r.ok ? `Universe saved: ${r.upserted} tickers${r.deactivated ? `, ${r.deactivated} retired` : ""}.` : `Couldn't save: ${r.problem}`);
      await load();
    } finally {
      setBusy(null);
    }
  };

  const check = async () => {
    setBusy("coverage");
    setMessage(null);
    try {
      const r = await (await fetch("/api/system/coverage", { method: "POST" })).json();
      setCoverage(r.report);
      if (r.saveProblem) setMessage(`Coverage checked, but the result was ${r.saveProblem}.`);
    } catch {
      setMessage("Coverage check failed. Try again in a minute.");
    } finally {
      setBusy(null);
    }
  };

  if (!status) return <p className="mt-6 text-sm text-slate-500">Loading…</p>;
  const { database: db, user, keys, universe } = status;
  const missing = coverage?.needs.filter((n) => !n.covered) ?? [];

  return (
    <div>
      {message && <p className="mt-4 rounded-2xl bg-white/5 p-3 text-sm text-slate-200">{message}</p>}

      <Panel title="Database (Supabase)">
        <p className="flex items-center gap-2 text-sm">
          <Dot ok={db.connected} warn={!db.configured} />
          {db.connected ? "Connected, tables ready" : db.problem}
        </p>
        {!db.connected && <p className="mt-2 text-xs text-slate-500">The app still works without it, but nothing is stored on the server. See the setup steps in the README.</p>}
      </Panel>

      <Panel title="You and your plan">
        <p className="text-sm text-slate-200">
          {user.name} · <span className="text-sea-300">{PLANS[user.plan].label} plan</span>
          <span className="text-slate-500"> ({user.source === "database" ? "from the database" : `built-in, until the database is connected${user.problem ? `: ${user.problem}` : ""}`})</span>
        </p>
        <p className="mt-2 text-xs text-slate-500">
          Features switched on for this plan ({user.features.length}): {user.features.join(", ")}. Which plan gets what is decided in{" "}
          <code className="text-slate-400">src/config/features.ts</code>.
        </p>
      </Panel>

      <Panel title="Data keys">
        <ul className="space-y-1 text-sm">
          {(["finnhub", "fmp", "fred"] as const).map((k) => (
            <li key={k} className="flex items-center gap-2">
              <Dot ok={keys[k]} />
              {k === "fmp" ? "Financial Modeling Prep" : k === "fred" ? "FRED" : "Finnhub"}: {keys[k] ? "key added" : "no key"}
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="Ticker universe">
        <p className="text-sm text-slate-200">
          {universe.bundled.total} tickers: {universe.bundled.usStocks} US stocks (S&amp;P 500) and {universe.bundled.usEtfs} US ETFs
          {universe.bundled.ukStocks + universe.bundled.ukEtfs > 0
            ? `, plus ${universe.bundled.ukStocks} UK stocks and ${universe.bundled.ukEtfs} UK ETFs.`
            : ". UK-listed shares are switched off (not covered by your free keys)."}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          In the database: {db.connected ? `${universe.inDatabase} tickers` : "not connected"} · list version {universe.version}
        </p>
        <button
          type="button"
          onClick={sync}
          disabled={!db.connected || busy !== null}
          className="mt-3 rounded-2xl bg-gradient-to-br from-accent-500 to-accent-800 px-4 py-2 text-sm text-white ring-1 ring-accent-400/40 disabled:opacity-40"
        >
          {busy === "sync" ? "Saving…" : "Save universe to database"}
        </button>
      </Panel>

      {db.connected && universe.inDatabase > 0 && <IngestPanel />}

      {brief && (
        <div className="mt-4">
          <DataSources brief={brief} />
        </div>
      )}

      <Panel title="What do my free keys cover?">
        <p className="text-xs text-slate-500">
          Makes about 30 small test requests; 18 of them use FMPMakes about 30 small test requests (well inside free limits). Run it once now, and again if you change keys.apos;s 250-a-day allowance, so run it only when something looks wrong or you change keys.
        </p>
        <button
          type="button"
          onClick={check}
          disabled={busy !== null}
          className="mt-3 rounded-2xl bg-gradient-to-br from-accent-500 to-accent-800 px-4 py-2 text-sm text-white ring-1 ring-accent-400/40 disabled:opacity-40"
        >
          {busy === "coverage" ? "Checking… (about 15 seconds)" : coverage ? "Check again" : "Check my data coverage"}
        </button>

        {coverage && (
          <div className="mt-4">
            <p className="mb-2 text-xs text-slate-500">Checked {new Date(coverage.checkedAt).toLocaleString("en-GB", { timeZone: "Europe/London" })} UK</p>
            <ul className="divide-y divide-white/5">
              {coverage.needs.map((n) => (
                <li key={n.need} className="py-2 text-sm">
                  <div className="flex items-start gap-2">
                    <span className="mt-1.5">
                      <Dot ok={n.covered} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-slate-100">
                        {n.need} <span className="text-slate-500">· {n.covered ? `covered by ${n.by.join(" + ")}` : "missing"}</span>
                      </p>
                      <p className="text-xs text-slate-500">{n.covered ? `Used for: ${n.usedFor}` : n.ifMissing}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            {missing.length === 0 && <p className="mt-2 text-sm text-sea-300">Everything the app needs is covered.</p>}
            <button type="button" onClick={() => setShowProbes((s) => !s)} className="mt-3 text-xs text-accent-300">
              {showProbes ? "Hide" : "Show"} each test request
            </button>
            {showProbes && (
              <ul className="mt-2 space-y-1 text-xs">
                {coverage.probes.map((p) => (
                  <li key={p.id} className="flex gap-2">
                    <Dot ok={p.status === "ok"} warn={p.status === "no_data" || p.status === "no_key"} />
                    <span className="text-slate-300">
                      {p.provider}: {p.label}
                      {p.status !== "ok" && p.detail && <span className="block text-slate-500">{p.detail}</span>}
                    </span>
                    <span className="ml-auto shrink-0 text-slate-500">{probeLabel[p.status]}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Panel>
    </div>
  );
}
