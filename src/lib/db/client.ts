/**
 * Supabase (free Postgres database) connection, SERVER SIDE ONLY.
 * Uses the secret key from Vercel environment variables; it is never sent to the browser.
 * If the variables aren't set yet, `getDb()` returns null and the app keeps working without a database.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cached: SupabaseClient | null | undefined;

/**
 * Keep only "https://xxxx.supabase.co". Supabase sometimes shows the URL with "/rest/v1/" on the end;
 * pasting that version makes every request fail with "Invalid path specified in request URL".
 */
export function cleanSupabaseUrl(raw?: string): string | undefined {
  const v = raw?.trim().replace(/^["']|["']$/g, "");
  if (!v) return undefined;
  try {
    return new URL(v.includes("://") ? v : `https://${v}`).origin;
  } catch {
    return v.replace(/\/+$/, "");
  }
}

export function dbConfig() {
  const url = cleanSupabaseUrl(process.env.SUPABASE_URL);
  const key = (process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY)?.trim();
  return { url, key, configured: !!url && !!key };
}

export function getDb(): SupabaseClient | null {
  if (cached !== undefined) return cached;
  const { url, key, configured } = dbConfig();
  cached = configured ? createClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
  return cached;
}

/** For tests. */
export function resetDbForTests() {
  cached = undefined;
}

/** Turn a database error into a short plain-English reason (never includes keys). */
export function dbReason(err: unknown): string {
  const msg = typeof err === "object" && err && "message" in err ? String((err as { message: unknown }).message) : String(err);
  const code = typeof err === "object" && err && "code" in err ? String((err as { code: unknown }).code) : "";
  if (code === "42P01" || /relation .* does not exist|Could not find the table/i.test(msg)) return "tables not created yet (run supabase/schema.sql)";
  if (/Invalid API key|JWT|apikey/i.test(msg)) return "database key rejected (check SUPABASE_SECRET_KEY)";
  if (/Invalid path specified/i.test(msg)) return "database address is wrong (SUPABASE_URL should be just https://xxxx.supabase.co)";
  if (/fetch failed|ENOTFOUND|getaddrinfo|network/i.test(msg)) return "can't reach the database (check SUPABASE_URL)";
  return msg.slice(0, 160);
}
