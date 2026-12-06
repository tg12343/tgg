-- Align tip lifetime: auto-delete channel teaser + payload after 4 hours.
-- Safe to re-run. Paste in Supabase → SQL Editor.

alter table public.app_settings
  alter column tip_ttl_hours set default 4;

update public.app_settings
set tip_ttl_hours = 4, updated_at = now()
where id = 1;
