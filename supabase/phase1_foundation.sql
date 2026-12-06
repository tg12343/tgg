-- Phase 1 foundation — run once in Supabase → SQL Editor (project owner).
-- Creates tip store + master settings and grants service_role access.

-- 1) channel_tips
create table if not exists channel_tips (
  chat_id bigint not null,
  message_id bigint not null,
  tip_text text not null default '',
  photo_file_id text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  primary key (chat_id, message_id)
);
create index if not exists channel_tips_expires_idx on channel_tips (expires_at);

-- 2) app_settings (single row master knobs)
create table if not exists app_settings (
  id integer primary key default 1 check (id = 1),
  tip_teaser text not null default '🔐',
  tip_button_prefix text not null default '🔥',
  tip_button_fallback text not null default 'Open',
  tip_ttl_hours integer not null default 48,
  tip_auto_label boolean not null default true,
  feature_ephemeral boolean not null default true,
  feature_ai_rewrite boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into app_settings (id)
values (1)
on conflict (id) do nothing;

-- 3) optional per-channel tip overrides (safe if channel_profiles missing)
do $$
begin
  if to_regclass('public.channel_profiles') is not null then
    alter table public.channel_profiles
      add column if not exists tip_button_label text not null default '',
      add column if not exists tip_teaser text not null default '';
  end if;
end $$;

-- 4) grants
grant usage on schema public to service_role, authenticated, anon;
grant select, insert, update, delete on table public.channel_tips to service_role;
grant select, insert, update, delete on table public.app_settings to service_role;
