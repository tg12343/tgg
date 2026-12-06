-- Master knobs for bot UX (single-row). Edit via Admin Settings or SQL.
-- Run in Supabase → SQL Editor after channel_tips.sql

create table if not exists app_settings (
  id integer primary key default 1 check (id = 1),
  tip_teaser text not null default '🔐',
  tip_button_prefix text not null default '🔥',
  tip_button_fallback text not null default 'Open',
  tip_ttl_hours integer not null default 4,
  tip_auto_label boolean not null default true,
  feature_ephemeral boolean not null default true,
  feature_ai_rewrite boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into app_settings (id)
values (1)
on conflict (id) do nothing;

grant select, insert, update, delete on table public.app_settings to service_role;
