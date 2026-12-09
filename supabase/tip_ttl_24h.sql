-- Channel tip wrap lifetime: delete teaser + payload after 24 hours.
alter table if exists public.app_settings
  alter column tip_ttl_hours set default 24;

update public.app_settings
set tip_ttl_hours = 24, updated_at = now()
where id = 1;
