-- Run once in Supabase → SQL Editor → Run
-- Creates operators table + quick login admin / admin

create table if not exists public.operators (
  id bigserial primary key,
  username text not null unique,
  password text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.operators add column if not exists password text;

grant select, insert, update, delete on table public.operators to service_role;
grant usage, select on all sequences in schema public to service_role;

insert into public.operators (username, password)
values ('admin', 'admin')
on conflict (username) do update
set password = excluded.password,
    updated_at = now();
