-- Tip payloads for ephemeral Open-button reveals (multi-channel).
-- Text + Telegram photo file_id only — no blobs.
-- Run in Supabase → SQL Editor (as project owner).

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

grant select, insert, update, delete on table public.channel_tips to service_role;
