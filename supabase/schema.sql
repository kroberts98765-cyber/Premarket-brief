-- ============================================================================
-- The Market Brief database tables (Supabase / Postgres).
-- HOW TO USE: Supabase dashboard → SQL Editor → New query → paste this whole file → Run.
-- Safe to run more than once (it only creates what's missing).
-- ============================================================================

-- ---------- Users and plans ----------
create table if not exists public.users (
  id          uuid primary key default gen_random_uuid(),
  name        text not null default 'Owner',
  email       text unique,
  plan        text not null default 'free' check (plan in ('free', 'pro')),
  is_owner    boolean not null default false,
  created_at  timestamptz not null default now()
);

-- You: the only user, on the Pro plan. (Only inserted if no owner exists yet.)
insert into public.users (name, plan, is_owner)
select 'Owner', 'pro', true
where not exists (select 1 from public.users where is_owner);

-- ---------- Per-user data (all tied to a user id) ----------
create table if not exists public.watchlist_items (
  user_id   uuid not null references public.users(id) on delete cascade,
  symbol    text not null,
  added_at  timestamptz not null default now(),
  primary key (user_id, symbol)
);

create table if not exists public.journal_entries (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.users(id) on delete cascade,
  symbol        text not null,
  thesis        text not null default '',
  horizon       text,
  -- e.g. [{"metric":"debtToEquity","op":">","value":1.5}]
  checks        jsonb not null default '[]'::jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists journal_entries_user_symbol on public.journal_entries (user_id, symbol);

create table if not exists public.user_settings (
  user_id     uuid primary key references public.users(id) on delete cascade,
  style       text not null default 'swing' check (style in ('long_term', 'swing', 'day')),
  noise_filter boolean not null default true,
  settings    jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

-- ---------- Shared market data ----------
create table if not exists public.tickers (
  symbol       text primary key,
  name         text not null,
  country      text not null check (country in ('US', 'UK')),
  kind         text not null check (kind in ('stock', 'etf')),
  sector       text,
  asset_class  text,
  index_name   text,
  -- lower number = loaded earlier by the ingestion queue
  priority     integer not null default 100,
  active       boolean not null default true,
  updated_at   timestamptz not null default now()
);
create index if not exists tickers_priority on public.tickers (active, priority);

-- Latest data per ticker (filled by the ingestion queue from Stage 2).
create table if not exists public.ticker_data (
  symbol        text primary key references public.tickers(symbol) on delete cascade,
  data_as_of    date,
  quote         jsonb,
  profile       jsonb,
  fundamentals  jsonb,
  history       jsonb,
  status        text not null default 'pending' check (status in ('pending', 'ok', 'partial', 'failed')),
  error         text,
  fetched_at    timestamptz
);

-- Stage 2 additions (safe to run again): when each part of a ticker's data was last loaded.
alter table public.ticker_data add column if not exists market_cap      numeric;
alter table public.ticker_data add column if not exists fundamentals_at timestamptz;
alter table public.ticker_data add column if not exists history_at      timestamptz;
create index if not exists ticker_data_fetched on public.ticker_data (fetched_at);

-- How many calls each data provider was sent per day (keeps FMP inside 250/day).
create table if not exists public.api_usage (
  day       date not null,
  provider  text not null,
  calls     integer not null default 0,
  primary key (day, provider)
);

-- One row that remembers the loader's state: when Refresh was last pressed, when the last batch ran.
create table if not exists public.ingest_state (
  id                    integer primary key default 1 check (id = 1),
  refresh_requested_at  timestamptz,
  last_batch_at         timestamptz,
  last_batch_summary    jsonb
);
insert into public.ingest_state (id) values (1) on conflict (id) do nothing;

-- Results of "Check my data coverage".
create table if not exists public.coverage_reports (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  results     jsonb not null
);

-- ---------- Security ----------
-- Turn on row-level security everywhere with NO public policies: only the app's server
-- (which uses the secret key) can read or write. Nobody can query these tables from a browser.
alter table public.users             enable row level security;
alter table public.watchlist_items   enable row level security;
alter table public.journal_entries   enable row level security;
alter table public.user_settings     enable row level security;
alter table public.tickers           enable row level security;
alter table public.ticker_data       enable row level security;
alter table public.coverage_reports  enable row level security;
alter table public.api_usage         enable row level security;
alter table public.ingest_state      enable row level security;
