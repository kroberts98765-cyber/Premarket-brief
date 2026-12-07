"use client";

/**
 * Shared data for every page: the briefing, ETFs, watchlists, refresh state and messages.
 * Loads the last saved briefing from this device instantly, then fetches fresh data once.
 * Moving between pages keeps the data (no reload).
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { Briefing, EtfSection } from "@/lib/types";
import { DEFAULT_WATCHLIST } from "@/config/calendar";

const STORAGE_KEY = "pmb:lastBriefing:v2";
const WATCHLIST_KEY = "pmb:watchlist:v1";
const MY_ETFS_KEY = "pmb:myEtfs:v1";
const LAST_ETFS_KEY = "pmb:lastEtfs:v1";

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function store(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: not important */
  }
}
const asList = (v: unknown, fallback: string[]) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : fallback);

export interface BriefState {
  brief: Briefing | null;
  etfs: EtfSection | null;
  watchlist: string[] | null;
  myEtfs: string[] | null;
  loading: boolean;
  elapsed: number;
  error: string | null;
  toast: { text: string; ok: boolean } | null;
  refresh: (opts?: { quiet?: boolean }) => Promise<void>;
  setWatchlist: (next: string[]) => void;
  setMyEtfs: (next: string[]) => void;
}

const Ctx = createContext<BriefState | null>(null);

export function useBrief(): BriefState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useBrief must be used inside BriefProvider");
  return v;
}

export default function BriefProvider({ children }: { children: React.ReactNode }) {
  const [brief, setBrief] = useState<Briefing | null>(null);
  const [etfs, setEtfs] = useState<EtfSection | null>(null);
  const [watchlist, setWatchlistState] = useState<string[] | null>(null);
  const [myEtfs, setMyEtfsState] = useState<string[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  const lastGenerated = useRef<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wlRef = useRef<string[]>(DEFAULT_WATCHLIST);
  const etfRef = useRef<string[]>([]);

  const showToast = (text: string, ok: boolean) => {
    setToast({ text, ok });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  };

  /** ETFs & Indices load separately, after the main briefing, to spread out data requests. */
  const loadEtfs = useCallback(async () => {
    try {
      const res = await fetch(`/api/etfs?mine=${encodeURIComponent(etfRef.current.join(","))}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as EtfSection;
      setEtfs(data);
      store(LAST_ETFS_KEY, data);
    } catch {
      /* keep showing the last saved ETF section */
    }
  }, []);

  const refresh = useCallback(
    async ({ quiet = false }: { quiet?: boolean } = {}) => {
      setLoading(true);
      setError(null);
      setElapsed(0);
      const started = Date.now();
      const tick = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000);
      const abort = new AbortController();
      const timeout = setTimeout(() => abort.abort(), 65_000);
      try {
        const res = await fetch(`/api/brief?watchlist=${encodeURIComponent(wlRef.current.join(","))}`, { cache: "no-store", signal: abort.signal });
        if (res.status === 401) {
          window.location.href = "/login";
          return;
        }
        if (!res.ok) throw new Error(res.status === 504 ? "the server took too long" : `server replied ${res.status}`);
        const data = (await res.json()) as Briefing;
        const same = lastGenerated.current === data.generatedAt;
        lastGenerated.current = data.generatedAt;
        setBrief(data);
        store(STORAGE_KEY, data);
        void loadEtfs();
        if (!quiet) {
          const bad = data.sources.filter((s) => s.state === "failed").length;
          if (same) showToast("Already up to date (refreshed moments ago)", true);
          else if (bad) showToast(`Updated · ${bad} source${bad === 1 ? "" : "s"} had problems (see Markets → Data sources)`, false);
          else showToast(`Updated in ${Math.max(1, Math.round((Date.now() - started) / 1000))}s · all sources working`, true);
        }
      } catch (e) {
        const msg =
          e instanceof Error && e.name === "AbortError"
            ? "it took too long"
            : e instanceof TypeError
              ? "couldn't reach the server, check your connection"
              : e instanceof Error
                ? e.message
                : "unknown error";
        setError(`Couldn't refresh (${msg}). Showing the last saved briefing. Try again in a minute.`);
      } finally {
        clearInterval(tick);
        clearTimeout(timeout);
        setLoading(false);
      }
    },
    [loadEtfs],
  );

  useEffect(() => {
    const saved = load<Briefing | null>(STORAGE_KEY, null);
    if (saved) setBrief(saved); // show instantly
    const wl = asList(load<unknown>(WATCHLIST_KEY, null), DEFAULT_WATCHLIST);
    const mine = asList(load<unknown>(MY_ETFS_KEY, null), []);
    wlRef.current = wl;
    etfRef.current = mine;
    setWatchlistState(wl);
    setMyEtfsState(mine);
    const lastEtfs = load<EtfSection | null>(LAST_ETFS_KEY, null);
    if (lastEtfs) setEtfs(lastEtfs);
    void refresh({ quiet: true }); // then fetch fresh data (no "updated" message on first load)
  }, [refresh]);

  const setWatchlist = useCallback(
    (next: string[]) => {
      wlRef.current = next;
      setWatchlistState(next);
      store(WATCHLIST_KEY, next);
      void refresh();
    },
    [refresh],
  );

  const setMyEtfs = useCallback(
    (next: string[]) => {
      etfRef.current = next;
      setMyEtfsState(next);
      store(MY_ETFS_KEY, next);
      void loadEtfs();
    },
    [loadEtfs],
  );

  return (
    <Ctx.Provider value={{ brief, etfs, watchlist, myEtfs, loading, elapsed, error, toast, refresh, setWatchlist, setMyEtfs }}>{children}</Ctx.Provider>
  );
}
