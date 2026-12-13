-- Join tracker: public channels the tracker bot is admin on.
-- Paste in Supabase SQL Editor. Safe to re-run.

create table if not exists public.tracker_channels (
  chat_id bigint primary key,
  title text,
  username text,
  chat_type text not null default 'channel',
  status text not null default 'active',
  bot_status text,
  added_by_user_id bigint,
  first_seen_at timestamptz not null default now(),
  last_event_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tracker_members (
  chat_id bigint not null,
  user_id bigint not null,
  username text,
  first_name text,
  last_name text,
  language_code text,
  is_premium boolean not null default false,
  is_bot boolean not null default false,
  status text not null default 'member',
  is_present boolean not null default true,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  joined_at timestamptz,
  left_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (chat_id, user_id)
);

create index if not exists tracker_members_chat_seen_idx
  on public.tracker_members (chat_id, first_seen_at desc);
create index if not exists tracker_members_chat_present_idx
  on public.tracker_members (chat_id) where is_present = true;
create index if not exists tracker_channels_status_idx
  on public.tracker_channels (status, last_event_at desc);

grant select, insert, update, delete on table public.tracker_channels to service_role;
grant select, insert, update, delete on table public.tracker_members to service_role;
