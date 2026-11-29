# Pre-Market Brief

A private, top-down pre-market dashboard (Macro → Markets & Sectors → Stocks → Calendar).
Personal research tool only, not financial advice.

## Status
Stage 1 (skeleton): passcode lock, collapsible cards, Refresh button, sample data,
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
