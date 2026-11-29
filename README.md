# Pre-Market Brief

A private, top-down pre-market dashboard (Macro → Markets & Sectors → Stocks → Calendar).
Personal research tool only, not financial advice.

## Status
Stage 1 (skeleton): passcode lock, teal/copper/burgundy glass theme, collapsible cards, Refresh button, sample data,
last briefing saved in the browser so it loads instantly.

## Environment variables (set in Vercel, never in code)
See `.env.example`.

| Name | Needed | What it does |
|---|---|---|
| `APP_PASSCODE` | Yes | Passcode to open the app |
| `SAMPLE_MODE` | No | `true` forces sample data |
| `FINNHUB_API_KEY`, `FMP_API_KEY`, `FRED_API_KEY` | Stage 2+ | Live data keys |

## Deploy
Import this GitHub repo into Vercel (Add New → Project), add `APP_PASSCODE`, deploy.
Every push to the branch redeploys automatically.

## Changing the look
- Colours: `tailwind.config.ts` (the `ink`, `sea`, `copper`, `wine` palettes).
- Which colour means what (bullish, bearish, impact levels): `src/lib/theme.ts`.
- Fonts: Manrope (headings and tickers, `font-display`) and Inter (text), loaded in `src/app/layout.tsx`.
