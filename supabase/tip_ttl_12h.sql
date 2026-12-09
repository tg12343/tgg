-- Channel tip wrap lifetime: delete teaser + payload after 12 hours.
alter table if exists public.app_settings
  alter column tip_ttl_hours set default 12;

update public.app_settings
set tip_ttl_hours = 12, updated_at = now()
where id = 1;
