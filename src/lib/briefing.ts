import type { Briefing } from "./types";
import { sampleBriefing } from "./sampleData";

/** True when we should show made-up data instead of calling real APIs. */
export function isSampleMode(): boolean {
  if (process.env.SAMPLE_MODE === "true") return true;
  // Live sources arrive in Stage 2; until then always use sample data.
  return true;
}

export async function buildBriefing(): Promise<Briefing> {
  try {
    if (isSampleMode()) return sampleBriefing();
    return sampleBriefing();
  } catch (err) {
    // Never let a failure break the page: fall back to sample data.
    const b = sampleBriefing();
    b.sources.push({ name: "Briefing builder", ok: false, sample: true, delay: "-", error: String(err) });
    return b;
  }
}
