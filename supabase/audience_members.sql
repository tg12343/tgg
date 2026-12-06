-- ============================================================
-- Audience ledger: every join/leave the bot sees on protected chats.
-- Forward-looking only (no historical backfill). Paste in Supabase SQL Editor.
-- Safe to re-run.
-- ============================================================

create table if not exists public.audience_members (
  chat_id bigint not null,
  user_id bigint not null,

  username text,
  first_name text,
  last_name text,
  language_code text,
  is_premium boolean not null default false,
  is_bot boolean not null default false,

  -- Telegram ChatMember status: member | administrator | creator | restricted | left | kicked
  status text not null default 'member',
  is_present boolean not null default true,

  chat_type text,
  chat_username text,
  chat_title text,
  owner_telegram_id bigint,

  -- Future: invite attempt results (unknown until we try user API)
  invite_privacy text not null default 'unknown',
  -- True once this user pressed Start / DMed our bot
  bot_started boolean not null default false,

  tags jsonb not null default '[]'::jsonb,
  source text not null default 'chat_member',

  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  joined_at timestamptz,
  left_at timestamptz,
  updated_at timestamptz not null default now(),

  primary key (chat_id, user_id)
);

create index if not exists audience_members_user_id_idx on public.audience_members (user_id);
create index if not exists audience_members_chat_present_idx
  on public.audience_members (chat_id) where is_present = true;
create index if not exists audience_members_owner_idx on public.audience_members (owner_telegram_id);
create index if not exists audience_members_bot_started_idx
  on public.audience_members (user_id) where bot_started = true;

grant select, insert, update, delete on table public.audience_members to service_role;
