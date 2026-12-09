# The Market Brief

A private, top-down pre-market dashboard for a UK-based swing and day trader:
**Macro → Markets & Sectors → Stocks to Watch → Calendar**, in short readable chunks.

> Personal research tool only, not financial advice. It never says "buy" or "sell".

Built with Next.js (TypeScript) and Tailwind, hosted free on Vercel. Your watchlist (stocks
and ETFs) is saved to your account in the database, the last briefing in your browser, and the server briefly reuses provider
answers to stay within free limits. Headlines are written by simple rules, not AI.

---

## 1. Set up (once)

1. On **vercel.com**, choose **Add New… → Project**, import this GitHub repo and set
   **Application Preset** to **Next.js**.
2. Under **Environment Variables**, add the keys below, then tap **Deploy**.
3. Every push to the branch redeploys automatically. After changing a variable, go to
   **Deployments → ⋯ → Redeploy**.

## 2. Keys (all free)

Add these in **Vercel → your project → Settings → Environment Variables**. Never put them in the
code. The names are listed in `.env.example`.

| Name | Needed? | Where to get it | Used for |
|---|---|---|---|
| `APP_PASSCODE` | **Yes** | You choose it | The passcode to open the app |
| `FINNHUB_API_KEY` | Recommended | finnhub.io/register | US prices, sectors, news, earnings dates and results |
| `FMP_API_KEY` | Recommended | site.financialmodelingprep.com/register | Index levels (incl. FTSE 100), gold, FX, treasury yields |
| `FRED_API_KEY` | Recommended | fredaccount.stlouisfed.org/apikeys | Backup closes (yields, VIX, oil, GBP/USD) and US release dates |
| `SAMPLE_MODE` | No | Set to `true` | Forces made-up sample data |

With no data keys the app runs on **sample data** (badge in the top bar). Each key you add switches on
the live data it covers. If a source fails, the app tries a backup, then falls back to sample data for
that card. The **Data sources & delays** panel at the bottom says what worked, what failed and how
delayed each source is.

## Database setup (Supabase, free)

The app stores the ticker list, market data, your watchlist, journal and settings in a free
Supabase database. Without it, the app still works but keeps nothing on the server.

1. Go to **supabase.com** → **Start your project** → sign in with GitHub.
2. **New project**: name it `market-brief`, set a database password (save it somewhere safe),
   choose the region **London (eu-west-2)**, plan **Free**, then **Create new project**. Wait ~2 minutes.
3. Left menu → **SQL Editor** → **New query**. Open `supabase/schema.sql` from this repo on GitHub,
   copy everything, paste it in, and tap **Run**. You should see "Success. No rows returned".
4. Get the two values for Vercel:
   - **Project URL**: top of the project page, tap **Connect** (or Project Settings → Data API) and copy
     the URL like `https://abcd1234.supabase.co`.
   - **Secret key**: Project Settings → **API Keys** → under **Secret keys** copy the key starting
     `sb_secret_` (older projects: the `service_role` key under "Legacy API keys").
5. In **Vercel → Settings → Environment Variables** add `SUPABASE_URL` and `SUPABASE_SECRET_KEY`,
   then **Deployments → ⋯ → Redeploy**.
6. In the app: footer → **Setup & status** → **Save universe to database**, then
   **Check my data coverage**.

Notes: every table is locked so only the app's server (with the secret key) can read or write it.
Free Supabase projects pause after about a week with no activity; open the app or tap **Restore**
in Supabase to wake it.

## Market data for every ticker (Stage 2)

The app can now load data for **all 567 tracked tickers** into Supabase, not just the handful the daily
briefing uses. It lives on **Setup & status → Market data for every ticker**.

**One-time step:** the database needs three small additions. In Supabase → **SQL Editor** → **New query**,
paste the whole of `supabase/schema.sql` again and tap **Run** (it's safe to run twice; it only adds
what's missing).

**How to use it:** tap **Start loading** and keep the page open. You'll see *Loaded X of 567*, a progress
bar, and your watchlist with a **data as of** date for each ticker. You can leave and come back; it carries
on from where it stopped. **Refresh all** marks everything out of date and loads it again from the start.

**What it loads per ticker:** latest price (Finnhub), key ratios and market size (Finnhub, refreshed weekly)
and about a year of daily prices (FMP, refreshed weekly). Each ticker gets a *data as of* date: the US trading
day its price belongs to.

**Order:** your watchlist first, then mega caps (Apple, Nvidia…), core ETFs, large caps, the rest of the
S&P 500 (biggest first, once their size is known), then other ETFs.

**Staying inside the free limits** (numbers in `SETTINGS.ingest` in `src/config/settings.ts`):
- **Finnhub (60 calls a minute):** one batch a minute, using at most 40 calls, so the briefing still has room.
  The server refuses a second batch inside the same minute, even from two open tabs. A first full load takes
  about 30 minutes; after that, a daily refresh is about 1 call per ticker (~15 minutes).
- **FMP (250 calls a day):** the loader uses at most 120 a day (counted in the `api_usage` table) and leaves the
  rest for the briefing. Price history for all 567 tickers therefore fills in over about 5 days; until then a
  ticker shows *price only so far*.
- If a provider says "too many requests", the loader pauses for a minute and carries on.

Prices are reloaded when they're over 20 hours old. It only runs while the Setup page is open (free Vercel
can't run it in the background every minute).

## Automatic weekday-morning load (GitHub)

A small GitHub job (`.github/workflows/morning-load.yml`) loads fresh data every weekday at about
5 am UK time (4:50 am in winter, 5:50 am in summer), so the app is up to date before you open it.
It presses "Refresh all", then asks the app for one batch a minute until everything is loaded
(about 30 minutes). The usual limits still apply. It's free (public repository).

Set it up once:
1. Make up a long random phrase (at least 20 characters, letters and numbers, no spaces).
2. **Vercel** → your project → Settings → Environment Variables → add `INGEST_SECRET` = that phrase → then Deployments → ⋯ → Redeploy.
3. **GitHub** → this repository → Settings → Secrets and variables → Actions → New repository secret:
   - `APP_URL` = your app's address (e.g. `https://your-app.vercel.app`)
   - `INGEST_SECRET` = the same phrase
4. Test it: GitHub → Actions → "Morning data load" → Run workflow. A green tick means it worked; tap the run to see progress.

The secret only opens the loader (load, refresh, status), nothing else in the app. Without
`INGEST_SECRET` in Vercel the job is simply refused. To stop it: Actions → Morning data load → ⋯ → Disable workflow.

## Plans and feature flags (for later)

- `users` table has a `plan` (`free` or `pro`); you are the only user, on `pro`.
- `src/config/features.ts` is the single list deciding which plan gets which feature.
- Per-user data (watchlist, journal, settings) is keyed by user id.
- Data-provider code lives in `src/lib/sources/`, separate from the screens.
- AI summaries are not built; the flag `aiSummaries` is empty and the code will go in `src/lib/ai/`.

## Before opening to others

Do **not** open the app to other people until all of these are done:
- **Licensed data**: free Finnhub/FMP/FRED terms are for personal use; showing their data to others
  needs a commercial data licence.
- **Payments**: a payment provider for the Pro plan (none is built).
- **FCA / legal review**: check the app stays "research and education", not regulated advice.
- **Privacy policy** (and UK GDPR basics) before storing anyone else's data.

## Layout and pages

- **Side panel** (iPad landscape) or **menu button** (portrait/phone): Today, the five **Top-down** pages, Calendar,
  your Watchlist (stocks and ETFs together), Settings, Setup & status, Get help, Lock app. Phones also have bottom tabs.
- **Find** (`/t`): search by symbol or name. Each ticker's page (`/t/AAPL`) shows a chart (saved daily
  closes, no extra FMP calls), "What's happening", performance vs the S&P 500, key figures explained in plain English
  (Finnhub, saved weekly; rules in `src/lib/tickerDetail.ts`), results (Finnhub earnings, cached) and news, plus an
  add-to-watchlist button. Tickers in movers, the heatmap, tables and tile news link to it.
- **Screener** (`/screener`): every saved ticker as flip cards (front: price line coloured by today's move, price,
  today's change; tap or swipe left for overall score, risk and the figure matching the first chosen idea) with a
  quick summary on top, or a "Detailed" sortable table (Performance, Company figures, Scores). Filtered by
  type, sector, text and combinable "ideas" defined in `src/lib/screener.ts` (edit or add your own there). Uses only
  saved data: no provider calls.
- **Market Movers** (`/why`): the day's 6 biggest risers and fallers (saved prices) as glass carousels, each
  with a likely reason from simple rules in `src/lib/whyMoved.ts`: results in the last few days (clear), else a
  recent headline naming the company that matches a price-moving kind (deal, analyst rating, outlook, drug/regulator,
  legal, leadership, contract), else moving with its sector ETF or the whole market, else "no clear reason". Uses
  Finnhub company news and earnings (cached 10 min); no FMP calls.
- **1–2 year shortlist** (`/shortlist`): per sector, up to 5 of the best Overall scorers that also score 55+ overall, Quality
  50+ and aren't in a downtrend, each with plain-English reasons (✓) and warnings (!: results due within 14 days,
  high beta, expensive, far below the high, mixed trend), plus the sector ETF. Picks are shown as a glass
  carousel: swipe, tap a side card or tap the dots. Rules in `src/lib/shortlist.ts`.
  Uses saved data plus one cached Finnhub earnings-calendar call; no FMP calls.
- **Long-term scores** (stock pages, Screener "Scores" view, `/scores` explains them): Value, Quality, Growth and
  Momentum 0–100 as percentile ranks (Value/Quality within the sector, Growth/Momentum across the S&P 500), an Overall
  average and a Risk level from beta. Rules in `src/lib/longScores.ts`; built from saved data only, cached for an hour.
  Separate from the "names to monitor" activity scores in `src/lib/scoring.ts`.
- **? button** (bottom right): quick tips for the current page, with a link to the full Help page.
- **Today**: greeting and one-line summary, 4 number cards (tap S&P 500 / FTSE 100 to open Markets, US 10-year / VIX to
  open Macro), a row of **Top-down** tiles that open each page, the S&P 500 chart with tone (opens Macro) / sectors
  (opens Sectors) / top name beside it, "Worth your attention", this week's schedule and the names-to-monitor table.
- **Top-down pages**, each with numbered tabs at the top to move between them:
  1. **Macro**: rates, dollar, VIX, oil, gold, GBP/USD and macro headlines.
  2. **Markets**: S&P 500, Nasdaq, Dow, FTSE 100 today and market headlines.
  3. **Sectors**: the 11 US sectors today, market mood, and each sector ETF's long-term trend.
  4. **ETFs**: your watched ETFs, core US ETFs, and bonds / commodities / regions.
  5. **Indices**: global indices with trends against their 50- and 200-day averages, plus notes.
  Every page opens with **What's happening**: 2–4 sentences written by simple rules from the data (no AI), in
  `src/lib/pageNotes.ts`.
  - Macro: each number has a 1-year chart (FRED; gold uses the saved GLD history) and a "what this means" line.
  - Markets: index chart (S&P 500 / Nasdaq / Dow / FTSE 100), **breadth** (how many S&P 500 stocks rose, % above their
    50- and 200-day averages, near 52-week highs/lows) and the **biggest movers**.
  - Sectors: **heatmap** of each sector ETF over 1D / 1W / 1M / 3M / 1Y (tap a column to sort, a sector for its biggest companies).
  - ETFs / Indices: 6-month trend line in every tile, and a sortable **Table** view.
- These figures come from the **saved market data** (Setup & status → Market data), worked out in `src/lib/store/`, so they
  use no extra provider calls. ETF tiles add a live Finnhub price when the limit allows, otherwise they show the saved price.
- **Data sources & delays** is now on **Setup & status**.
- **Calendar**, **Settings** (colour theme incl. your own colour, watchlist) and **Help**.

Styles: glass panels and the background glow are in `src/app/globals.css`; colour themes in
`src/config/themes.ts`. Green = up and red = down never change with the theme.

## Your view and the noise filter

At the top of **Today** (and in **Settings**) pick **Day**, **Swing** or **Long-term**, and switch whenever you like.
It is saved to your account until you switch again. Every view has the same sections; only the order and starting
defaults change (rules in `src/lib/prefs.ts`):

- **Day**: S&P 500 chart on 1 week, today's events, today's names; Screener sorted by today's risers.
- **Swing**: this week's names and events first, chart on 3 months; Screener sorted by the best past month.
- **Long-term**: top long-term picks from the shortlist, the top-down tiles, chart on 1 year; Screener sorted by overall score.

The **noise filter** (Settings: Off / Normal / Strict) hides analyst price-target tweaks, market round-ups and repeated
headlines, and low-importance calendar events (Strict: also medium ones and headlines over a day old). Results for your
watchlist stocks are always kept, and a "Show" link brings back anything hidden.

## 3. Daily use

- Open the app: the last briefing shows instantly, then it refreshes itself.
- **Refresh** asks every source again. Answers are reused for a short time to respect free limits
  (prices ~5 min, index levels and other FMP data 1 h, news 10 min, calendars 3 h, 52-week data 1 day), and taps
  within 30 seconds reuse the briefing just built.
- Tap a card to open it, or use the bottom bar to jump to a section.

**At the top:** *Today in 3 lines* (mood, key events, stocks to watch) and *Since <last visit>*: what
changed since your previous day's briefing (mood, stocks joining/leaving the list, bias changes,
ETF/index trend flips, new big calendar events). A snapshot is saved on the device once per day; the
first day just saves, changes show from the next day. **Pull down** from the top of the page to refresh.

## 4. Change the watchlist

Tap the small ☆ on any stock or ETF card, or open **Watchlist** and use **Add or remove** under Stocks
or ETFs (max 15 each). The page shows everything you're watching as flip cards. Lists are saved to your
account (`watchlist_items` and `user_settings`), so every device you sign in on shows the same lists; the
first time, a device's own lists are copied up. With no database they stay on each device.

To change the starting list before anything is saved, edit `DEFAULT_WATCHLIST` in `src/config/calendar.ts`.

## 5. ETFs & Indices (5th tile / "ETFs" tab)

A long-term view of global indices, core US ETFs, bonds/commodities/regions, the 11 sector ETFs and
the ETFs on your watchlist. To add your own, tap the small ☆ on an ETF card, or open **Watchlist → ETFs →
Add or remove**, type a US-listed ETF (e.g. `VOO`) and tap **Add** (max 15, saved to your account).

- Each row: price, today's move, where it sits in its 52-week range, and a trend label.
- **Trend:** indices compare the price with their 50- and 200-day averages (FMP); ETFs use 6- and
  12-month returns (Finnhub). Up on both = Uptrend, down on both = Downtrend, otherwise Mixed.
- Indices that FMP doesn't provide use a labelled US-listed ETF stand-in (e.g. EWJ for the Nikkei).
- It loads just after the main briefing. ETF long-term figures are saved for a day; on the first open
  of the day a few rows may say "loading" if Finnhub asks the app to slow down. Pull down to refresh a minute later.
- Each group is one **swipeable row** (3 tiles visible on iPad landscape, 2 portrait, 1 on a phone);
  swipe sideways or use the ‹ › buttons. **Tap a tile** to show, in a panel below the row, its one-line summary and up to 5 recent headlines (last 7 days):
  the ETF's own news from Finnhub (indices use their stand-in ETF, e.g. EWJ for the Nikkei) plus general
  market headlines that mention it by keyword. News loads only when you tap and is saved for 30 minutes.
  Keywords live in `ETF_KEYWORDS` in `src/config/etfs.ts`.
- Edit the lists in `src/config/etfs.ts`. Research only: it never says buy or sell.

## 6. Change the scoring weights and rules

Everything adjustable lives in **`src/config/`**. Edit a number on GitHub, commit, and Vercel redeploys.

| What | File | Setting |
|---|---|---|
| Stock scoring weights (Today / This Week) | `settings.ts` | `scoring.today`, `scoring.week` |
| Watchlist boost, minimum score, list length | `settings.ts` | `watchlistBoost`, `minScore`, `maxPerList` |
| Macro headline thresholds (e.g. what counts as "yields rising") | `settings.ts` | `macro` |
| Cache times (free-limit protection) | `settings.ts` | `cacheSeconds` |
| News keyword rules and clickbait filter | `news.ts` | `NEWS_RULES`, `NEWS_NOISE` |
| Fed and Bank of England dates, large-cap list | `calendar.ts` | `FOMC_DECISIONS`, `BOE_DECISIONS`, `LARGE_CAPS` |
| Stock → sector mapping | `sectors.ts` | `TICKER_SECTOR` |
| Colours (background, gradients, up/down) | `tailwind.config.ts` (project root) | `ink`, `graphite`, `wine`, `sea`, `copper` |

**How a stock is scored:** each factor scores 0–1, is multiplied by its weight, and the total is
scaled to 0–100 (factors with no data are left out). Then the watchlist boost is added.

- **Move:** size of the latest price change.
- **Volume:** volume compared with normal.
- **Catalyst:** earnings today, a recent beat or miss, or analyst/guidance/deal news.
- **Top-down fit:** moving with its sector, plus a bonus when that suits the macro tone.
- **52-wk range:** close to its 52-week high or low.
- **Events:** earnings coming up, or rate-sensitive ahead of key data.

**Bias** (bullish / bearish / watch) adds up simple up/down signals. Stocks with earnings just ahead
stay "watch".

## 7. Data delays

- **FMP:** delayed / end-of-day.
- **Finnhub:** latest US price, no pre-market prices.
- **FRED:** previous close, about 1 day behind.

US figures in the morning reflect the previous US session (the US cash market opens 14:30 UK).
UK company earnings and UK data releases aren't covered by these free sources.

## 8. For developers

`npm install`, then `npm test` (fake provider responses, no network needed), `npm run typecheck`
and `npm run build`.
