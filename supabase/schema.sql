-- ONE table only: public.users
-- Each row = one customer (Telegram user + plan + payment + channel).
-- Run in Supabase → SQL Editor (fresh project). For existing data use migrate_to_one_table.sql

create table if not exists users (
  telegram_id bigint primary key,
  username text,
  first_name text,

  -- onboarding wizard
  flow_state text not null default 'idle',

  -- plan
  selected_plan text,                          -- 1ch | 3ch | 5ch
  plan_status text not null default 'none',    -- none | pending_payment | active | expired
  plan_started_at timestamptz,                 -- current paid period start
  plan_expires_at timestamptz,                 -- current paid period end (30 days)

  -- payment (manual for now; upgrade later)
  payment_amount integer,
  payment_method text default 'manual',
  payment_status text not null default 'none', -- none | pending | paid | failed
  paid_at timestamptz,

  -- latest / primary channel (easy to see in Table Editor)
  channel_username text,
  channel_chat_id bigint,
  channel_title text,
  channel_status text,                         -- pending | verified | revoked
  channel_verified_at timestamptz,

  -- extra channels for 3ch/5ch plans (upgrade path)
  -- [{username, chat_id, title, status, verified_at}]
  channels jsonb not null default '[]'::jsonb,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists users_plan_status_idx on users(plan_status);
create index if not exists users_channel_chat_id_idx on users(channel_chat_id);
create index if not exists users_channel_username_idx on users(channel_username);

-- Admin console logins (not Telegram customers)
create table if not exists operators (
  id bigserial primary key,
  username text not null unique,
  password text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Single-row USDT wallet (edit in Supabase; bot QR is generated from address)
create table if not exists payment_settings (
  id integer primary key default 1 check (id = 1),
  network_label text not null default 'USDT · TRC20',
  trc20_address text not null,
  updated_at timestamptz not null default now()
);

