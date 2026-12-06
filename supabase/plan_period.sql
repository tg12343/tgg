-- Plan period tracking (1 month = 30 days from approval / renew)
-- Run in Supabase → SQL Editor

alter table public.users
  add column if not exists plan_started_at timestamptz,
  add column if not exists plan_expires_at timestamptz;

-- Backfill active customers from paid_at when present
update public.users
set
  plan_started_at = coalesce(plan_started_at, paid_at),
  plan_expires_at = coalesce(plan_expires_at, paid_at + interval '30 days')
where plan_status = 'active'
  and paid_at is not null
  and (plan_started_at is null or plan_expires_at is null);

create index if not exists users_plan_expires_at_idx on public.users (plan_expires_at);
