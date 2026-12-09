import { glass } from "@/lib/theme";

/**
 * HELP: a plain-English guide to every part of the app. Add a section when a new feature is built.
 */
const SECTIONS: { title: string; body: React.ReactNode }[] = [
  {
    title: "The idea in one line",
    body: (
      <p>
        A calm, top-down research brief: first the big picture (rates, the dollar, fear), then which sectors and regions are strong or weak, then individual
        names worth monitoring. Short cards, one headline each, detail when you tap.
      </p>
    ),
  },
  {
    title: "Getting around",
    body: (
      <ul>
        <li>
          <b>Today</b>: your daily brief in a few minutes. Start here. Pick a view at the top, <b>Day</b>, <b>Swing</b> or <b>Long-term</b>, whenever you like: it changes what comes first on Today and how
          the Screener starts sorted, never what&apos;s there. The <b>noise filter</b> (Settings) hides low-importance events and headlines, with a
          &ldquo;Show&rdquo; link so nothing is lost.
        </li>
        <li>
          <b>Top-down pages</b>, read in order: <b>Macro</b> (rates, dollar, fear gauge, oil, gold), <b>Markets</b> (US and UK index
          moves), <b>Sectors</b> (which US sectors lead and lag), <b>ETFs</b> and <b>Indices</b> (long-term trends). Open them from the side
          panel, the tiles on Today, or the numbered tabs at the top of each page.
        </li>
        <li>
          <b>Calendar</b>: upcoming economic data, Fed and Bank of England decisions and big-company earnings, in UK time.
        </li>
        <li>
          <b>Find</b>: search by symbol or name. Each ticker has its own page: price chart, &ldquo;What&apos;s happening&rdquo;, performance against the S&amp;P 500,
          key figures explained in plain English, results (earnings) and news, plus a button to add it to your watchlist. Tap a ticker almost anywhere
          (biggest movers, heatmap companies, tables, tile news) to open it.
        </li>
        <li>
          <b>Screener</b>: narrow all tracked stocks and ETFs with plain-English &ldquo;ideas&rdquo; (in an uptrend, near a 52-week high, cheap-looking, dividend payers,
          fast growers…), a sector and stock/ETF filter, then sort. Each match is a card: tap it or swipe it left to flip it and see its overall score, risk and the figure that matters for your idea
          (&ldquo;Show scores on all&rdquo; flips every card). &ldquo;Detailed&rdquo; switches to the full table with Performance, Company figures and Scores columns.
          Your filters are kept while you look at a stock and come back.
        </li>
        <li>
          <b>Market Movers</b>: the day&apos;s biggest risers and fallers, each with the likely reason (results, a news headline, its sector or the whole
          market) and the recent headlines about it. Tap a headline for a preview. The reasons come from simple rules, so treat them as a pointer, not proof.
        </li>
        <li>
          <b>1–2 year shortlist</b>: for each sector, up to 5 of the best long-term scorers (swipe through them) that are sound businesses and not falling, with the reasons they score well (✓)
          and things to know first (!), such as results due soon or higher risk. Each sector also shows its ETF, if you&apos;d rather own the whole sector. A starting
          point for research, not advice.
        </li>
        <li>
          <b>Long-term scores</b>: every S&amp;P 500 stock is scored 0–100 on Value, Quality, Growth and Momentum, plus an Overall score and a Risk level. See them on
          each stock&apos;s page and in the Screener&apos;s Scores view. <a href="/scores">How scores work</a> explains exactly how they&apos;re calculated.
        </li>
        <li>
          <b>Settings</b>: colour theme, watchlist, and the link to Setup &amp; status.
        </li>
        <li>
          <b>Refresh</b>: pull down from the top of any page. The app also refreshes itself when you open it.
        </li>
      </ul>
    ),
  },
  {
    title: "Today's brief (top panel)",
    body: (
      <ul>
        <li>
          <b>Today&apos;s tone</b>: Risk-on, Risk-off, Mixed signals or Steady, worked out from yields, the dollar and the VIX by simple rules.
        </li>
        <li>
          <b>Mood / Events / Watch</b>: why the tone is what it is, the key event, and today&apos;s top names to monitor.
        </li>
        <li>
          <b>Since …</b>: what changed since your previous day&apos;s visit (mood, names joining or leaving the list, trend flips, new big events). It&apos;s
          saved on this device, so it starts working from your second day.
        </li>
      </ul>
    ),
  },
  {
    title: "The S&P 500 chart",
    body: (
      <p>
        Daily closing prices for the S&amp;P 500 (the 500 biggest US companies). Choose 1W, 1M, 3M or 1Y. The badge shows the change over that period. Touch and
        drag on the chart to see any day&apos;s close. Prices are end-of-day, not live.
      </p>
    ),
  },
  {
    title: "Market mood",
    body: (
      <p>
        Of the 11 US sectors, how many are up, flat (within ±0.15%) or down today. The biggest bubble is the largest group. Lots of sectors up together is
        &quot;broad&quot; strength; only one or two up is &quot;narrow&quot;.
      </p>
    ),
  },
  {
    title: "Names to monitor",
    body: (
      <ul>
        <li>Stocks with notable activity, scored 0–100 by rules: price move, volume, news or earnings catalyst, fit with the strongest sectors, nearness to the 52-week high or low, and upcoming events.</li>
        <li>Each card shows how its score was made up, a one-line reason, the catalyst, and a bias: <b>bullish</b>, <b>bearish</b> or <b>watch</b>.</li>
        <li>These are screened candidates to research, never buy or sell advice.</li>
        <li>Add your own stocks under <b>Your watchlist → Edit</b>; they get a small score boost and their own news.</li>
      </ul>
    ),
  },
  {
    title: "Event load and the calendar",
    body: (
      <p>
        The heat strip shows how busy each of the next 7 days is: darker squares mean more or bigger events. High-impact events (CPI, jobs, central banks,
        mega-cap earnings) count most. Each day is labelled Low, Medium or High. Tap through to the full calendar.
      </p>
    ),
  },
  {
    title: "ETFs & Indices",
    body: (
      <ul>
        <li>A long-term view of world indices and popular ETFs, in swipeable rows.</li>
        <li>
          <b>Trend</b>: indices compare today&apos;s price with their 50- and 200-day averages; ETFs use 6- and 12-month returns. Up on both = Uptrend, down on
          both = Downtrend, otherwise Mixed.
        </li>
        <li>The bar shows where the price sits between its 52-week low and high. Tap a tile for its summary and recent news.</li>
        <li>Add your own ETFs with the small ☆ on any ETF card, or under <b>Watchlist → ETFs → Add or remove</b>. They get their own row here.</li>
      </ul>
    ),
  },
  {
    title: "Colours",
    body: (
      <p>
        <span className="text-sea-300">Green</span> always means up or positive and <span className="text-wine-300">red</span> always means down or negative,
        whatever theme you choose. Grey labels (like Watch, Mixed, Medium) are neutral. Change the accent colour in Settings.
      </p>
    ),
  },
  {
    title: "Data and delays",
    body: (
      <ul>
        <li>Free data from Finnhub, Financial Modeling Prep and FRED. It is delayed: prices are the latest US session or end-of-day; yields are the previous close.</li>
        <li>UK-listed shares aren&apos;t covered by the free data plans, so the UK is shown through the FTSE 100 index and UK ETFs.</li>
        <li><b>Setup &amp; status</b> shows what worked on the last refresh (Data sources &amp; delays), the database, and what your keys cover.</li>
        <li>If a source fails, the rest of the app still works.</li>
      </ul>
    ),
  },
  {
    title: "Important",
    body: <p>This is a personal research tool only, not financial advice. It never tells you to buy or sell.</p>,
  },
];

export default function HelpPage() {
  return (
    <>
      <div className="px-1 pt-1">
        <h2 className="font-display text-2xl font-medium tracking-tight text-white">Help</h2>
        <p className="mt-0.5 text-sm text-slate-400">How each part of the app works, in plain English.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {SECTIONS.map((s) => (
          <section key={s.title} className={`rounded-3xl p-4 text-sm leading-relaxed text-slate-300 sm:p-5 ${glass} [&_li]:mt-1.5 [&_li]:list-disc [&_li]:pl-1 [&_ul]:pl-4 [&_b]:font-medium [&_b]:text-slate-100`}>
            <h3 className="mb-2 font-display text-base font-medium text-white">{s.title}</h3>
            {s.body}
          </section>
        ))}
      </div>
      <p className="pt-2 text-center text-xs text-slate-500">That&apos;s everything for now. More help will appear here as new features are added.</p>
    </>
  );
}
