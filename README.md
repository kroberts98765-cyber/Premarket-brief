# Pre-Market Brief

A private, top-down pre-market dashboard (Macro → Markets & Sectors → Stocks → Calendar).
Personal research tool only, not financial advice.

## Status
- Stage 1: passcode lock, glass theme, Refresh, sample data, last briefing saved in the browser.
- Stage 2: live Macro and Markets & Sectors from free data sources, with rule-based headlines.

## Environment variables (set in Vercel, never in code)
See `.env.example`.

| Name | Needed | What it does |
|---|---|---|
| `APP_PASSCODE` | Yes | Passcode to open the app |
| `FINNHUB_API_KEY` | Recommended | US stock/ETF prices, sector performance (free: 60 calls/min) |
| `FRED_API_KEY` | Recommended | US 10-year yield, VIX, dollar, oil, GBP/USD daily closes (free) |
| `FMP_API_KEY` | Optional | Real index levels incl. FTSE 100, gold, oil (free: 250 calls/day, some symbols only) |
| `SAMPLE_MODE` | No | `true` forces sample data |

With no data keys the app runs on sample data. Any key you add switches on live data for what it covers.

## How data is fetched
Each number has a chain of sources, tried in order until one works (`src/lib/market.ts`):
real index from FMP → ETF stand-in from Finnhub (e.g. SPY for the S&P 500) → FRED daily close.
Each tile shows where its number came from. The "Data sources & delays" panel shows which
providers worked and why any failed. One broken source never breaks the page.

Responses are cached on the server (Vercel Data Cache) to stay within free limits:
Finnhub 5 min, FMP 15 min, FRED 60 min.

## Changing rules and thresholds
Everything tunable is in `src/config/settings.ts`: cache times, headline thresholds
(e.g. what counts as "yields rising"), and the list of sector ETFs.
Headline wording rules are in `src/lib/rules.ts`.

## Changing the look
- Colours: `tailwind.config.ts` (`ink`, `sea`, `copper`, `wine`; `up`/`down` for chart bars).
- Which colour means what: `src/lib/theme.ts`.
- Fonts: Manrope (headings, `font-display`) and Inter (text), loaded in `src/app/layout.tsx`.

## Tests
`npm test` runs the rule and data-fallback tests with fake provider responses (no network needed).

## Deploy
Import this GitHub repo into Vercel, add the environment variables, deploy.
Every push to the branch redeploys automatically.
