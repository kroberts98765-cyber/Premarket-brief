"use client";

/** The main content cards, shared by the Today, Markets and Calendar pages. Each opens on tap. */
import { useState } from "react";
import Card from "./Card";
import { EventList, ItemList, SectorBars, StockTabs } from "./Details";
import { NewsList, ResultsList } from "./News";
import { CalendarPreview, MacroPreview, MarketsPreview, StocksPreview } from "./Previews";
import WatchlistEditor from "./WatchlistEditor";
import { EtfDetail, EtfPreview } from "./Etfs";
import { useBrief } from "./BriefProvider";
import { ETF_SETTINGS } from "@/config/etfs";
import { SETTINGS } from "@/config/settings";
import type { Briefing } from "@/lib/types";

function useOpen(initial = false) {
  const [open, setOpen] = useState(initial);
  return { open, toggle: () => setOpen((o) => !o) };
}

export function MacroCard({ brief, defaultOpen }: { brief: Briefing; defaultOpen?: boolean }) {
  const { open, toggle } = useOpen(defaultOpen);
  return (
    <Card id="macro" label="Macro" headline={brief.macro.headline} tone={brief.macro.tone} sample={brief.macro.sample} open={open} onToggle={toggle} preview={<MacroPreview macro={brief.macro} />}>
      <ItemList items={brief.macro.items} notes={brief.macro.notes} />
      <NewsList title="Macro headlines" items={brief.macro.news} />
    </Card>
  );
}

export function MarketsCard({ brief, defaultOpen }: { brief: Briefing; defaultOpen?: boolean }) {
  const { open, toggle } = useOpen(defaultOpen);
  return (
    <Card id="markets" label="Markets & Sectors" headline={brief.markets.headline} tone={brief.markets.tone} sample={brief.markets.sample} open={open} onToggle={toggle} preview={<MarketsPreview markets={brief.markets} />}>
      <ItemList items={brief.markets.items} notes={brief.markets.notes} />
      <SectorBars sectors={brief.markets.sectors ?? []} />
      <NewsList title="Market headlines" items={brief.markets.news} />
    </Card>
  );
}

export function StocksCard({ brief, defaultOpen }: { brief: Briefing; defaultOpen?: boolean }) {
  const { open, toggle } = useOpen(defaultOpen);
  const { watchlist, setWatchlist } = useBrief();
  const sample = brief.stocks.sample && (brief.sampleMode || (!brief.stocks.news && !brief.stocks.results));
  return (
    <Card id="stocks" label="Names to monitor" headline={brief.stocks.headline} sample={sample} open={open} onToggle={toggle} preview={<StocksPreview stocks={brief.stocks} />}>
      <p className="mb-3 text-xs text-slate-500">
        Stocks with notable activity to monitor. Not recommendations.
        {brief.stocks.sample && !brief.sampleMode && (brief.stocks.news || brief.stocks.results) && (
          <span className="ml-1 text-copper-300">Shortlist is sample data (stock prices unavailable); news and results below are live.</span>
        )}
      </p>
      <StockTabs today={brief.stocks.today} week={brief.stocks.week} />
      {watchlist && <WatchlistEditor list={watchlist} max={SETTINGS.scoring.watchlistMax} onChange={setWatchlist} />}
      <NewsList title="Company news" items={brief.stocks.news} />
      <ResultsList items={brief.stocks.results} />
    </Card>
  );
}

export function CalendarCard({ brief, defaultOpen }: { brief: Briefing; defaultOpen?: boolean }) {
  const { open, toggle } = useOpen(defaultOpen);
  return (
    <Card id="calendar" label="Calendar" headline={brief.calendar.headline} sample={brief.calendar.sample} open={open} onToggle={toggle} preview={<CalendarPreview calendar={brief.calendar} />}>
      <EventList title="Today" events={brief.calendar.today} />
      <EventList title="This Week (next 7 days)" events={brief.calendar.thisWeek} />
      <EventList title="Next 2 Weeks" events={brief.calendar.next2Weeks} />
      {brief.calendar.notes?.map((n) => (
        <p key={n} className="mt-2 text-xs text-slate-500">
          {n}
        </p>
      ))}
    </Card>
  );
}

export function EtfsCard({ defaultOpen }: { defaultOpen?: boolean }) {
  const { open, toggle } = useOpen(defaultOpen);
  const { etfs, myEtfs, setMyEtfs } = useBrief();
  return (
    <Card
      id="etfs"
      label="ETFs & Indices"
      headline={etfs?.headline ?? "Loading the long-term view…"}
      tone={etfs?.tone}
      sample={etfs?.sample}
      open={open}
      wide
      onToggle={toggle}
      preview={<EtfPreview section={etfs} />}
    >
      {etfs ? (
        <EtfDetail
          section={etfs}
          editor={
            myEtfs && (
              <WatchlistEditor
                list={myEtfs}
                max={ETF_SETTINGS.myEtfsMax}
                title="My ETFs"
                help="Add US-listed ETFs you hold or are researching. They appear in a 'My ETFs' group above."
                noun="ETFs"
                example="VOO"
                onChange={setMyEtfs}
              />
            )
          }
        />
      ) : (
        <p className="text-sm text-slate-500">Loading…</p>
      )}
    </Card>
  );
}

export function Skeleton() {
  return (
    <div className="space-y-4" aria-hidden>
      <div className="h-28 animate-pulse rounded-3xl bg-white/[0.06]" />
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-40 animate-pulse rounded-3xl bg-white/[0.045]" />
        ))}
      </div>
    </div>
  );
}
