/**
 * Who is using the app.
 *
 * Today: the app is private behind your passcode, so the current user is always the "owner" row in the
 * users table (created by supabase/schema.sql, plan = pro). If the database isn't set up yet, a built-in
 * owner with the same plan is used so nothing breaks.
 *
 * Later (when opening to others): replace `getCurrentUser` with real sign-in. Everything per-user
 * (watchlist, journal, settings) is already keyed by `user.id`.
 */
import type { Plan } from "@/config/features";
import { dbReason, getDb } from "./db/client";

export interface AppUser {
  id: string;
  name: string;
  plan: Plan;
  /** Where this user record came from. */
  source: "database" | "built-in";
}

export const BUILT_IN_OWNER: AppUser = { id: "owner", name: "Owner", plan: "pro", source: "built-in" };

export async function getCurrentUser(): Promise<{ user: AppUser; problem?: string }> {
  const db = getDb();
  if (!db) return { user: BUILT_IN_OWNER, problem: "database not connected" };
  try {
    const { data, error } = await db.from("users").select("id, name, plan").eq("is_owner", true).limit(1).maybeSingle();
    if (error) return { user: BUILT_IN_OWNER, problem: dbReason(error) };
    if (!data) return { user: BUILT_IN_OWNER, problem: "no owner user in the database (re-run supabase/schema.sql)" };
    const plan: Plan = data.plan === "free" ? "free" : "pro";
    return { user: { id: String(data.id), name: String(data.name ?? "Owner"), plan, source: "database" } };
  } catch (err) {
    return { user: BUILT_IN_OWNER, problem: dbReason(err) };
  }
}
