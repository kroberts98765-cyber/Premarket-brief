import { SETTINGS } from "@/config/settings";

export type Provider = "finnhub" | "fmp" | "fred";

/** Keeps a tally of what worked per provider, so the app can show which sources failed. */
export class Recorder {
  private stats: Record<Provider, { attempts: number; ok: number; lastError?: string }> = {
    finnhub: { attempts: 0, ok: 0 },
    fmp: { attempts: 0, ok: 0 },
    fred: { attempts: 0, ok: 0 },
  };
  attempt(p: Provider) {
    this.stats[p].attempts++;
  }
  success(p: Provider) {
    this.stats[p].ok++;
  }
  fail(p: Provider, why: string) {
    this.stats[p].lastError = why;
  }
  get(p: Provider) {
    return this.stats[p];
  }
}

/** Turn an HTTP status into a short plain-English reason. Never includes the URL (it contains the key). */
function reason(status: number): string {
  if (status === 401) return "key rejected";
  if (status === 402 || status === 403) return "not included in free plan";
  if (status === 429) return "free-tier rate limit reached";
  if (status >= 500) return "provider is having problems";
  return `error ${status}`;
}

/**
 * Fetch JSON safely: returns null instead of throwing, records the outcome,
 * and lets Next.js/Vercel cache the response for `SETTINGS.cacheSeconds[provider]`.
 */
export async function fetchJson<T = unknown>(url: string, provider: Provider, rec: Recorder): Promise<T | null> {
  rec.attempt(provider);
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(SETTINGS.timeoutMs),
      next: { revalidate: SETTINGS.cacheSeconds[provider] },
    } as RequestInit);
    if (!res.ok) {
      rec.fail(provider, reason(res.status));
      return null;
    }
    const data = (await res.json()) as T;
    return data;
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    rec.fail(provider, name === "TimeoutError" || name === "AbortError" ? "timed out" : "couldn't connect");
    return null;
  }
}
