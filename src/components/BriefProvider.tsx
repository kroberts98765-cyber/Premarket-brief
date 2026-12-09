"use client";

/**
 * Shared data for every page: the briefing, ETFs, watchlists, refresh state and messages.
 * Loads the last saved briefing from this device instantly, then fetches fresh data once.
 * Moving between pages keeps the data (no reload).
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { ListsReply, SavedLists } from "@/lib/lists";
import { cleanPrefs, DEFAULT_PREFS, type Prefs } from "@/lib/prefs";
import type { Briefing, EtfSection } from "@/lib/types";
import { DEFAULT_WATCHLIST } from "@/config/calendar";

const STORAGE_KEY = "pmb:lastBriefing:v2";
const WATCHLIST_KEY = "pmb:watchlist:v1";
const MY_ETFS_KEY = "pmb:myEtfs:v1";
const LAST_ETFS_KEY = "pmb:lastEtfs:v1";
const PREFS_KEY = "pmb:prefs:v1";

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
  /** Where the lists are kept: "account" (database, same on every device), "device" (this browser only), null while checking. */
  listsSavedTo: "account" | "device" | null;
  /** Your view (Day / Swing / Long-term) and noise filter. */
  prefs: Prefs;
  setPrefs: (next: Partial<Prefs>) => void;
  showToast: (text: string, ok: boolean) => void;
}

const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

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
  const [listsSavedTo, setListsSavedTo] = useState<"account" | "device" | null>(null);
  const [prefs, setPrefsState] = useState<Prefs>(DEFAULT_PREFS);
  const prefsRef = useRef<Prefs>(DEFAULT_PREFS);
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  /** Save the lists to your account (one save at a time, in order). */
  const saveLists = useCallback((patch: Partial<SavedLists>) => {
    saving.current = saving.current
      .then(() => fetch("/api/lists", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }))
      .then((r) => (r.ok ? (r.json() as Promise<ListsReply>) : null))
      .then((r) => setListsSavedTo(r?.ok ? "account" : "device"))
      .catch(() => setListsSavedTo("device"));
  }, []);

  /** Fetch the lists saved to your account and use them. Returns which lists changed. */
  const pullLists = useCallback(async (): Promise<{ watchlist: boolean; myEtfs: boolean }> => {
    const none = { watchlist: false, myEtfs: false };
    try {
      await saving.current; // never overwrite a change that's still being saved
      const res = await fetch("/api/lists", { cache: "no-store" });
      const r = res.ok ? ((await res.json()) as ListsReply) : null;
      if (!r?.ok || !r.lists) {
        setListsSavedTo("device");
        return none;
      }
      setListsSavedTo("account");
      if (!r.stored) {
        // First time: copy this device's lists to your account.
        saveLists({ watchlist: wlRef.current, myEtfs: etfRef.current, prefs: prefsRef.current });
        return none;
      }
      if (r.lists.prefs.view !== prefsRef.current.view || r.lists.prefs.noise !== prefsRef.current.noise) {
        prefsRef.current = r.lists.prefs;
        setPrefsState(r.lists.prefs);
        store(PREFS_KEY, r.lists.prefs);
      }
      const changed = { watchlist: !sameList(r.lists.watchlist, wlRef.current), myEtfs: !sameList(r.lists.myEtfs, etfRef.current) };
      if (changed.watchlist) {
        wlRef.current = r.lists.watchlist;
        setWatchlistState(r.lists.watchlist);
        store(WATCHLIST_KEY, r.lists.watchlist);
      }
      if (changed.myEtfs) {
        etfRef.current = r.lists.myEtfs;
        setMyEtfsState(r.lists.myEtfs);
        store(MY_ETFS_KEY, r.lists.myEtfs);
      }
      return changed;
    } catch {
      setListsSavedTo("device");
      return none;
    }
  }, [saveLists]);

  useEffect(() => {
    const saved = load<Briefing | null>(STORAGE_KEY, null);
    if (saved) setBrief(saved); // show instantly
    const wl = asList(load<unknown>(WATCHLIST_KEY, null), DEFAULT_WATCHLIST);
    const mine = asList(load<unknown>(MY_ETFS_KEY, null), []);
    wlRef.current = wl;
    etfRef.current = mine;
    const p = cleanPrefs(load<unknown>(PREFS_KEY, null));
    prefsRef.current = p;
    setPrefsState(p);
    setWatchlistState(wl);
    setMyEtfsState(mine);
    const lastEtfs = load<EtfSection | null>(LAST_ETFS_KEY, null);
    if (lastEtfs) setEtfs(lastEtfs);
    // Get the lists saved to your account first (briefly), then fetch fresh data (no "updated" message on first load).
    void Promise.race([pullLists(), new Promise((r) => setTimeout(r, 2500))]).then(() => refresh({ quiet: true }));

    // Coming back to the app (e.g. after changing the list on another device): pick up any changes.
    const onShow = () => {
      if (document.visibilityState !== "visible") return;
      void pullLists().then((c) => {
        if (c.watchlist) void refresh({ quiet: true });
        else if (c.myEtfs) void loadEtfs();
      });
    };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [refresh, pullLists, loadEtfs]);

  const setWatchlist = useCallback(
    (next: string[]) => {
      wlRef.current = next;
      setWatchlistState(next);
      store(WATCHLIST_KEY, next);
      saveLists({ watchlist: next });
      // Several quick changes (e.g. tapping a few stars) refresh the briefing once.
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
      refreshTimer.current = setTimeout(() => void refresh({ quiet: true }), 1500);
    },
    [refresh, saveLists],
  );

  const setMyEtfs = useCallback(
    (next: string[]) => {
      etfRef.current = next;
      setMyEtfsState(next);
      store(MY_ETFS_KEY, next);
      saveLists({ myEtfs: next });
      void loadEtfs();
    },
    [loadEtfs, saveLists],
  );

  const setPrefs = useCallback(
    (next: Partial<Prefs>) => {
      const p = { ...prefsRef.current, ...next };
      prefsRef.current = p;
      setPrefsState(p);
      store(PREFS_KEY, p);
      saveLists({ prefs: p });
    },
    [saveLists],
  );

  return (
    <Ctx.Provider value={{ brief, etfs, watchlist, myEtfs, loading, elapsed, error, toast, refresh, setWatchlist, setMyEtfs, listsSavedTo, showToast, prefs, setPrefs }}>{children}</Ctx.Provider>
  );
}
