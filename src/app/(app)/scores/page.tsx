import Link from "next/link";
import { Panel } from "@/components/TopDown";

const FACTORS = [
  {
    name: "Value",
    q: "Is it cheap or pricey for what it earns?",
    measures: ["P/E (price ÷ yearly profit): lower is better", "Price ÷ book value (what the company owns): lower is better", "Price ÷ sales: lower is better"],
    vs: "other companies in the same sector",
    why: "A bank and a software company are valued very differently, so each company is compared with its own sector. Companies that made a loss rank lowest on P/E.",
  },
  {
    name: "Quality",
    q: "Is it a profitable business without too much debt?",
    measures: ["Profit margin (profit from each $1 of sales): higher is better", "Return on equity (profit on the owners' money): higher is better", "Debt compared with what it owns: lower is better"],
    vs: "other companies in the same sector",
    why: "Some industries naturally have thin margins or more debt (supermarkets, utilities), so this is compared within the sector too.",
  },
  {
    name: "Growth",
    q: "Are sales and profits rising?",
    measures: ["Sales growth over the last year", "Profit-per-share growth over the last year", "Sales growth per year over 3 years", "Profit-per-share growth per year over 3 years"],
    vs: "the whole S&P 500",
    why: "Growth is compared across the whole market: fast growth is fast whatever the industry.",
  },
  {
    name: "Momentum",
    q: "Is the price trending up?",
    measures: ["Price change over 1 year", "Price change over 6 months", "Price change over 3 months", "How far the price is above (or below) its 200-day average"],
    vs: "the whole S&P 500",
    why: "Prices that have been rising tend to keep rising for a while (and falling ones keep falling), though trends always end eventually.",
  },
];

/** How scores work: plain-English explanation of the long-term scores. */
export default function ScoresHelpPage() {
  return (
    <>
      <div className="px-1 pt-1">
        <h2 className="font-display text-2xl font-medium tracking-tight text-white">How scores work</h2>
        <p className="mt-0.5 text-sm text-slate-400">Every S&amp;P 500 stock gets long-term scores from 0 to 100. Here&apos;s exactly how they&apos;re worked out.</p>
      </div>

      <Panel title="The idea in one minute">
        <ul className="space-y-2 text-sm leading-relaxed text-slate-300">
          <li>
            <b className="text-white">A score is a ranking.</b> A Value score of 80 means the stock looks better value than about 80% of the companies it&apos;s compared with. 50 is
            middle of the pack.
          </li>
          <li>
            <b className="text-white">Each score averages a few measures.</b> For example, Value averages the rankings for P/E, price-to-book and price-to-sales. A score needs at least two
            measures, otherwise it shows &ldquo;–&rdquo;.
          </li>
          <li>
            <b className="text-white">Overall</b> is the average of Value, Quality, Growth and Momentum (it needs at least three of them).
          </li>
          <li>
            <b className="text-white">Colours:</b> 70+ is strong (green), 55–69 above average, 46–54 average, 31–45 below average, 30 or less weak (red).
          </li>
          <li>
            <b className="text-white">Risk level</b> is separate and comes from beta: how much the price tends to swing compared with the market. Under 0.8 is Low, 0.8–1.2 Medium,
            over 1.2 High.
          </li>
        </ul>
      </Panel>

      {FACTORS.map((f) => (
        <Panel key={f.name} title={f.name}>
          <p className="text-sm text-slate-200">{f.q}</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-400">
            {f.measures.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-slate-500">
            Compared with {f.vs}. {f.why}
          </p>
        </Panel>
      ))}

      <Panel title="Good to know">
        <ul className="space-y-2 text-sm leading-relaxed text-slate-300">
          <li>Everything comes from data the app already saves: prices and history from the daily load, company figures from Finnhub (refreshed weekly). No AI, no extra API calls.</li>
          <li>ETFs aren&apos;t scored: they&apos;re baskets of many companies, so there&apos;s no single business to judge. Their pages show performance instead.</li>
          <li>
            High scores don&apos;t mean &ldquo;buy&rdquo; and low scores don&apos;t mean &ldquo;sell&rdquo;. A cheap stock can be cheap for a good reason, and a strong trend can reverse.
            Use scores to decide what to research next.
          </li>
          <li>
            These long-term scores are different from the scores in <b className="text-white">Names to monitor</b> on Today. Those measure what&apos;s worth watching <i>today</i>
            (big moves, unusual volume, news, upcoming results).
          </li>
        </ul>
        <p className="mt-3 text-sm">
          <Link href="/screener" className="text-accent-300">
            Open the Screener
          </Link>{" "}
          and choose <b>Scores</b> to see and sort every stock&apos;s scores.
        </p>
      </Panel>
    </>
  );
}
