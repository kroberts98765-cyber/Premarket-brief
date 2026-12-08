// Works in both the Edge middleware and Node API routes (Web Crypto).
export const AUTH_COOKIE = "pmb_auth";

export async function tokenFor(passcode: string): Promise<string> {
  const data = new TextEncoder().encode(`premarket-brief:${passcode}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Compare two strings without leaking timing information. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** The loader addresses the morning GitHub job may call (nothing else). */
export const ROBOT_PATHS = ["/api/ingest/batch", "/api/ingest/refresh", "/api/ingest/status"];

/**
 * True when a request comes from the scheduled GitHub job: it must target a loader address and send
 * "Authorization: Bearer <INGEST_SECRET>". Turned off unless INGEST_SECRET is set (20+ characters).
 */
export function isRobotRequest(pathname: string, authHeader: string | null, secret: string | undefined): boolean {
  if (!secret || secret.trim().length < 20 || !authHeader) return false;
  if (!ROBOT_PATHS.includes(pathname.replace(/\/$/, ""))) return false;
  const m = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  return !!m && safeEqual(m[1], secret.trim());
}
