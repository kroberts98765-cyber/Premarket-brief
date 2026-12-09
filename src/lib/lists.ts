/**
 * Your watchlist and My ETFs, saved in the database so every device you sign in on shows the same lists.
 * SERVER SIDE ONLY. The watchlist lives in `watchlist_items` (one row per stock, oldest first) and
 * My ETFs in `user_settings.settings.myEtfs`, both tied to the current user (today: the owner).
 * With no database (or in sample mode) nothing is saved here and each device keeps its own lists.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { ETF_SETTINGS } from "@/config/etfs";
import { SETTINGS } from "@/config/settings";
import { dbReason, getDb } from "@/lib/db/client";
import { cleanPrefs, type Prefs } from "@/lib/prefs";
import { getCurrentUser } from "@/lib/users";

export interface SavedLists {
  watchlist: string[];
  myEtfs: string[];
  /** Your view and noise filter (kept with the lists so every device uses the same). */
  prefs: Prefs;
}

export interface ListsReply {
  /** True when the lists are kept in the database. */
  ok: boolean;
  /** True once lists have been saved at least once (false: copy this device's lists up). */
  stored: boolean;
  lists?: SavedLists;
  problem?: string;
}

const VALID = /^[A-Z][A-Z0-9.\-]{0,9}$/;

/** Upper-case, drop anything that isn't a ticker, remove repeats, keep at most `max`. */
export function cleanList(v: unknown, max: number): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const x of v) {
    const s = typeof x === "string" ? x.trim().toUpperCase() : "";
    if (VALID.test(s) && !out.includes(s)) out.push(s);
  }
  return out.slice(0, max);
}

const LIMITS = { watchlist: SETTINGS.scoring.watchlistMax, myEtfs: ETF_SETTINGS.myEtfsMax };

type Owner = { db: SupabaseClient; userId: string; problem?: undefined } | { db?: undefined; problem: string };

async function owner(): Promise<Owner> {
  const db = getDb();
  if (!db) return { problem: "database not connected" };
  const { user, problem } = await getCurrentUser();
  if (user.source !== "database") return { problem: problem ?? "no user in the database" };
  return { db, userId: user.id };
}

export async function loadLists(): Promise<ListsReply> {
  try {
    const o = await owner();
    if (!o.db) return { ok: false, stored: false, problem: o.problem };
    const [items, prefs] = await Promise.all([
      o.db.from("watchlist_items").select("symbol, added_at").eq("user_id", o.userId).order("added_at", { ascending: true }),
      o.db.from("user_settings").select("settings").eq("user_id", o.userId).maybeSingle(),
    ]);
    if (items.error) return { ok: false, stored: false, problem: dbReason(items.error) };
    if (prefs.error) return { ok: false, stored: false, problem: dbReason(prefs.error) };
    const settings = (prefs.data?.settings ?? {}) as Record<string, unknown>;
    return {
      ok: true,
      stored: typeof settings.listsSavedAt === "string",
      lists: {
        watchlist: cleanList((items.data ?? []).map((r) => r.symbol), LIMITS.watchlist),
        myEtfs: cleanList(settings.myEtfs, LIMITS.myEtfs),
        prefs: cleanPrefs(settings.prefs),
      },
    };
  } catch (err) {
    return { ok: false, stored: false, problem: dbReason(err) };
  }
}

/** Save whichever lists are given (the other is left as it is), then return what's saved. */
export async function saveLists(patch: Partial<Record<keyof SavedLists, unknown>>): Promise<ListsReply> {
  try {
    const o = await owner();
    if (!o.db) return { ok: false, stored: false, problem: o.problem };
    const { db, userId } = o;

    if (patch.watchlist !== undefined) {
      const list = cleanList(patch.watchlist, LIMITS.watchlist);
      // Remove what's no longer on the list…
      let del = db.from("watchlist_items").delete().eq("user_id", userId);
      if (list.length) del = del.not("symbol", "in", `(${list.map((s) => `"${s}"`).join(",")})`);
      const gone = await del;
      if (gone.error) return { ok: false, stored: false, problem: dbReason(gone.error) };
      // …and add new ones after the existing ones (existing rows keep their place).
      if (list.length) {
        const base = Date.now();
        const rows = list.map((symbol, i) => ({ user_id: userId, symbol, added_at: new Date(base + i).toISOString() }));
        const add = await db.from("watchlist_items").upsert(rows, { onConflict: "user_id,symbol", ignoreDuplicates: true });
        if (add.error) return { ok: false, stored: false, problem: dbReason(add.error) };
      }
    }

    const prefs = await db.from("user_settings").select("settings").eq("user_id", userId).maybeSingle();
    if (prefs.error) return { ok: false, stored: false, problem: dbReason(prefs.error) };
    const settings: Record<string, unknown> = { ...((prefs.data?.settings ?? {}) as Record<string, unknown>), listsSavedAt: new Date().toISOString() };
    if (patch.myEtfs !== undefined) settings.myEtfs = cleanList(patch.myEtfs, LIMITS.myEtfs);
    if (patch.prefs !== undefined) settings.prefs = cleanPrefs(patch.prefs);
    const up = await db.from("user_settings").upsert({ user_id: userId, settings, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (up.error) return { ok: false, stored: false, problem: dbReason(up.error) };

    return loadLists();
  } catch (err) {
    return { ok: false, stored: false, problem: dbReason(err) };
  }
}
