-- Website checkout orders (unique USDT amounts for matching concurrent payments).
-- Run in Supabase → SQL Editor.

create table if not exists public.web_orders (
  id uuid primary key default gen_random_uuid(),
  public_id text not null unique,

  -- customer
  full_name text not null,
  telegram_id text not null,
  plan_code text not null,
  plan_label text not null,
  channel_count integer not null check (channel_count > 0),
  channels jsonb not null default '[]'::jsonb,

  -- pricing (USDT TRC-20)
  base_amount_usdt numeric(12, 2) not null,
  expected_amount_usdt numeric(12, 4) not null,
  network_label text not null default 'USDT · TRC20',
  pay_address text not null,

  -- lifecycle
  -- awaiting_payment → submitted (user clicked I've paid) → paid (admin/watcher) → expired/cancelled
  status text not null default 'awaiting_payment'
    check (status in ('awaiting_payment', 'submitted', 'paid', 'expired', 'cancelled')),
  submitted_at timestamptz,
  paid_at timestamptz,
  tx_id text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists web_orders_expected_open_uidx
  on public.web_orders (expected_amount_usdt)
  where status in ('awaiting_payment', 'submitted');

create index if not exists web_orders_status_idx on public.web_orders (status);
create index if not exists web_orders_telegram_idx on public.web_orders (telegram_id);
create index if not exists web_orders_created_idx on public.web_orders (created_at desc);

grant select, insert, update, delete on table public.web_orders to service_role;
