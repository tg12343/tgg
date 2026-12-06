-- Per-channel voice / slang used on every AI rewrite + customer web dashboard
-- Run in Supabase → SQL Editor

create table if not exists channel_profiles (
  chat_id bigint primary key,
  owner_telegram_id bigint references users(telegram_id) on delete set null,
  username text,
  title text,
  slang_notes text not null default '',
  persona text not null default '',
  structure_hints text not null default '',
  sample_safe_posts jsonb not null default '[]'::jsonb,
  tagline text not null default '',
  language_pref text not null default 'hinglish', -- hinglish | hindi | en
  tip_button_label text not null default '', -- empty = use app_settings / auto
  tip_teaser text not null default '',       -- empty = use app_settings tip_teaser
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists channel_profiles_owner_idx on channel_profiles(owner_telegram_id);

-- Customer web logins (issued after payment; separate from Telegram operators)
create table if not exists customer_accounts (
  id bigserial primary key,
  telegram_id bigint not null unique references users(telegram_id) on delete cascade,
  username text not null unique,
  password text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists customer_accounts_username_idx on customer_accounts(username);

-- Optional: last processed Telegram update (webhook / restart safety)
create table if not exists bot_runtime (
  id integer primary key default 1 check (id = 1),
  last_update_id bigint,
  updated_at timestamptz not null default now()
);

insert into bot_runtime (id, last_update_id)
values (1, null)
on conflict (id) do nothing;
