import { SETTINGS } from "@/config/settings";

export type Provider = "finnhub" | "fmp" | "fred";

/** Keeps a tally of what worked per provider, so the app can show which sources failed. */
export class Recorder {
  private stats: Record<Provider, { attempts: number; ok: number; errors: string[] }> = {
    finnhub: { attempts: 0, ok: 0, errors: [] },
    fmp: { attempts: 0, ok: 0, errors: [] },
    fred: { attempts: 0, ok: 0, errors: [] },
  };
  /** Set when any provider replies "too many requests"; callers can stop sending more. */
  rateLimited = false;
  attempt(p: Provider) {
    this.stats[p].attempts++;
  }
  success(p: Provider) {
    this.stats[p].ok++;
  }
  fail(p: Provider, why: string) {
    if (!this.stats[p].errors.includes(why)) this.stats[p].errors.push(why);
  }
  get(p: Provider) {
    return this.stats[p];
  }
  /** Failures grouped by reason, e.g. "not available with this key: GBPUSD, GCUSD". */
  summary(p: Provider): string | undefined {
    const e = this.stats[p].errors;
    if (e.length === 0) return undefined;
    const groups = new Map<string, string[]>();
    for (const msg of e) {
      const i = msg.indexOf(": ");
      const [what, why] = i >= 0 ? [msg.slice(0, i), msg.slice(i + 2)] : ["", msg];
      const list = groups.get(why) ?? [];
      if (what) list.push(what);
      groups.set(why, list);
    }
    return [...groups.entries()]
      .map(([why, list]) => (list.length === 0 ? why : `${why}: ${list.slice(0, 4).join(", ")}${list.length > 4 ? ` +${list.length - 4} more` : ""}`))
      .join("; ");
  }
}

/** Turn an HTTP status into a short plain-English reason. Never includes the URL (it contains the key). */
function reason(status: number): string {
  if (status === 401) return "key rejected";
  if (status === 402 || status === 403) return "not available with this key";
  if (status === 429) return "rate limit reached, try again shortly";
  if (status >= 500) return "provider is having problems";
  return `error ${status}`;
}

/**
 * Fetch JSON safely: returns null instead of throwing, records the outcome,
 * and lets Next.js/Vercel cache the response for `SETTINGS.cacheSeconds[provider]`.
 */
export async function fetchJson<T = unknown>(
  url: string,
  provider: Provider,
  rec: Recorder,
  label?: string,
  revalidateSeconds?: number,
  timeoutMs: number = SETTINGS.timeoutMs,
): Promise<T | null> {
  const tag = (why: string) => (label ? `${label}: ${why}` : why);
  rec.attempt(provider);
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      next: { revalidate: revalidateSeconds ?? SETTINGS.cacheSeconds[provider] },
    } as RequestInit);
    if (!res.ok) {
      if (res.status === 429) rec.rateLimited = true;
      rec.fail(provider, tag(reason(res.status)));
      return null;
    }
    const data = (await res.json()) as T;
    return data;
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    rec.fail(provider, tag(name === "TimeoutError" || name === "AbortError" ? "timed out" : "couldn't connect"));
    return null;
  }
}
