-- Migrate: users + subscriptions + payments + channels  →  ONE users table
-- Supabase → SQL Editor → Run once. Safe to re-run column adds.

-- 1) Add new columns on users (ignore errors if already exist by using IF NOT EXISTS pattern)
alter table public.users add column if not exists plan_status text not null default 'none';
alter table public.users add column if not exists payment_amount integer;
alter table public.users add column if not exists payment_method text default 'manual';
alter table public.users add column if not exists payment_status text not null default 'none';
alter table public.users add column if not exists paid_at timestamptz;
alter table public.users add column if not exists channel_username text;
alter table public.users add column if not exists channel_chat_id bigint;
alter table public.users add column if not exists channel_title text;
alter table public.users add column if not exists channel_status text;
alter table public.users add column if not exists channel_verified_at timestamptz;
alter table public.users add column if not exists channels jsonb not null default '[]'::jsonb;

-- 2) Copy latest subscription → users
update public.users u
set
  selected_plan = coalesce(u.selected_plan, s.plan_code),
  plan_status = case
    when s.status = 'active' then 'active'
    when s.status = 'pending_payment' then 'pending_payment'
    else coalesce(nullif(u.plan_status, 'none'), s.status, 'none')
  end,
  paid_at = coalesce(u.paid_at, s.paid_at),
  updated_at = now()
from (
  select distinct on (telegram_id) *
  from public.subscriptions
  order by telegram_id, id desc
) s
where u.telegram_id = s.telegram_id;

-- 3) Copy latest payment → users
update public.users u
set
  payment_amount = coalesce(u.payment_amount, p.amount),
  payment_method = coalesce(u.payment_method, p.method, 'manual'),
  payment_status = case
    when p.status = 'paid' then 'paid'
    when p.status = 'pending' then 'pending'
    else coalesce(nullif(u.payment_status, 'none'), p.status, 'none')
  end,
  paid_at = coalesce(u.paid_at, p.paid_at),
  updated_at = now()
from (
  select distinct on (telegram_id) *
  from public.payments
  order by telegram_id, id desc
) p
where u.telegram_id = p.telegram_id;

-- 4) Copy channels into jsonb + primary channel columns (prefer verified, else latest)
update public.users u
set
  channels = coalesce(agg.channels_json, '[]'::jsonb),
  channel_username = coalesce(u.channel_username, prim.username),
  channel_chat_id = coalesce(u.channel_chat_id, prim.chat_id),
  channel_title = coalesce(u.channel_title, prim.title),
  channel_status = coalesce(u.channel_status, prim.status),
  channel_verified_at = coalesce(u.channel_verified_at, prim.verified_at),
  updated_at = now()
from (
  select
    telegram_id,
    jsonb_agg(
      jsonb_build_object(
        'username', username,
        'chat_id', chat_id,
        'title', title,
        'status', status,
        'verified_at', verified_at
      )
      order by id
    ) as channels_json
  from public.channels
  group by telegram_id
) agg
left join lateral (
  select c.*
  from public.channels c
  where c.telegram_id = agg.telegram_id
  order by case when c.status = 'verified' then 0 else 1 end, c.id desc
  limit 1
) prim on true
where u.telegram_id = agg.telegram_id;

-- 5) Drop old tables (no longer used)
drop table if exists public.payments cascade;
drop table if exists public.subscriptions cascade;
drop table if exists public.channels cascade;

-- 6) Indexes + grants for the single table
create index if not exists users_plan_status_idx on public.users(plan_status);
create index if not exists users_channel_chat_id_idx on public.users(channel_chat_id);
create index if not exists users_channel_username_idx on public.users(channel_username);

grant usage on schema public to service_role, authenticated, anon;
grant select, insert, update, delete on table public.users to service_role;
grant select, insert, update, delete on table public.users to authenticated;
