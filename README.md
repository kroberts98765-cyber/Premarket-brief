# Pre-Market Brief

A private, top-down pre-market dashboard (Macro → Markets & Sectors → Stocks → Calendar).
Personal research tool only, not financial advice.

## Status
- Stage 1: passcode lock, glass theme, Refresh, sample data, last briefing saved in the browser.
- Stage 2: live Macro and Markets & Sectors from free data sources, with rule-based headlines.
- Stage 3: calendar of economic events, central bank decisions and earnings (Today / This Week / Next 2 Weeks).
- Stage 4: filtered news headlines in each card and recent earnings results (reported vs expected).
- Stage 5: scored stock shortlists (Today / This Week) and an editable watchlist.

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

## Calendar
- Fed and Bank of England decision dates live in `src/config/calendar.ts`. Add next year's dates when
  they're published (links are in that file).
- Economic releases: FMP economic calendar (US, UK, EU) → backup: FRED US release dates.
- Earnings: Finnhub earnings calendar → backup: FMP. Shown for mega caps (High impact), large caps
  and anything on the watchlist (`DEFAULT_WATCHLIST` in the same file). Edit `LARGE_CAPS` to change the list.
- UK data releases aren't available on the free sources unless FMP's economic calendar is on your plan.
- "This Week" means the next 7 days; "Next 2 Weeks" is days 8–21. All times are UK time.

## News and earnings results
- Headlines: Finnhub market news plus company news for each watchlist stock (last 48 hours).
- A headline is kept only if it matches a market-moving keyword group (rates, inflation, economy, trade,
  upgrades/downgrades, guidance, earnings, M&A, regulation, market moves) or mentions a watchlist stock.
  Clickbait ("3 best stocks to buy…") is always dropped. Edit the rules in `src/config/news.ts`.
- Each headline goes to one card: rates/economy → Macro; M&A/regulation/market moves → Markets;
  company news → Stocks. At most 5 per card, newest first, with source and UK time.
- Earnings results: last 14 days for large companies and the watchlist, from Finnhub (backup: FMP).
  Beat / miss = EPS more than 2% above / below estimate (change `inLinePct`).

## Stock shortlist and watchlist
- **Watchlist:** open Stocks to Watch → "Your watchlist" → **Edit**. Type a US ticker (e.g. AMZN) and tap Add;
  tap a ticker to remove it. It's saved on your device and sent with every refresh (max 15).
  The starting list is `DEFAULT_WATCHLIST` in `src/config/calendar.ts`.
- **Stocks scanned:** watchlist first, then large companies reporting this week, mega caps, recent reporters
  and other large caps. One FMP batch call if your key allows it (up to 60 stocks); otherwise Finnhub for the
  first 16 (to respect its 60 calls/minute limit).
- **Scoring weights:** `SETTINGS.scoring` in `src/config/settings.ts`. Each factor scores 0–1 × its weight,
  scaled to 0–100; watchlist adds a flat boost. Factors:
  - *Move*: size of the latest price change.
  - *Volume*: today's volume vs average (FMP) or 10-day vs 3-month average (Finnhub).
  - *Catalyst*: earnings today, a recent earnings beat/miss, or analyst/guidance/deal news about the stock.
  - *Top-down fit*: the stock is moving with its sector, weighted by how strong the sector is, with a bonus
    when that fits the macro tone (risk-on → cyclicals, risk-off → defensives).
  - *52-wk range*: close to its 52-week high or low.
  - *Events*: earnings coming up, or a rate-sensitive sector ahead of CPI/jobs/central bank days.
- **Bias** (bullish / bearish / watch) adds up simple signals: price direction, sector direction, near high/low,
  upgrades/downgrades, earnings beat/miss. Stocks with earnings just ahead stay "watch".
- Wording is always "stocks with notable activity to monitor". It never says buy or sell.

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
