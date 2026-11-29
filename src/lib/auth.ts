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
