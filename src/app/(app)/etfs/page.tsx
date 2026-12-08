"use client";

import Link from "next/link";
import { useBrief } from "@/components/BriefProvider";
import { Carousel } from "@/components/Etfs";
import { Panel, TopDownHeader } from "@/components/TopDown";

const IDS = ["mine", "core", "assets"];

/** 4. ETFs: your ETFs, core US ETFs, and bonds/commodities/regions, each with its long-term trend. */
export default function EtfsPage() {
  const { etfs, myEtfs } = useBrief();
  const groups = IDS.map((id) => etfs?.groups.find((g) => g.id === id)).filter((g): g is NonNullable<typeof g> => !!g);
  return (
    <>
      <TopDownHeader title="ETFs" blurb="Long-term view of popular ETFs: price, where it sits in its 52-week range, returns and trend. Tap a tile for its news." />
      {!etfs ? (
        <Panel>
          <p className="text-sm text-slate-500">Loading ETFs…</p>
        </Panel>
      ) : (
        <>
          {groups.map((g) => (
            <Panel key={g.id}>
              <Carousel title={g.title} rows={g.rows} grid />
              {g.id === "mine" && (
                <Link href="/my-etfs" className="mt-1 inline-block text-sm text-accent-300">
                  Manage My ETFs →
                </Link>
              )}
            </Panel>
          ))}
          {!myEtfs?.length && (
            <Link href="/my-etfs" className="px-1 text-sm text-accent-300">
              Pick my own ETFs →
            </Link>
          )}
          <p className="px-1 text-[11px] leading-relaxed text-slate-500">
            Trend uses 6- and 12-month returns (both up = uptrend, both down = downtrend). Sector ETFs are on the Sectors page. Research only, not recommendations.
          </p>
        </>
      )}
    </>
  );
}
