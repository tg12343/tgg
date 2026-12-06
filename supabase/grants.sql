-- Run after schema / migrate. Keep in sync with new tables.

grant usage on schema public to service_role, authenticated, anon;

grant select, insert, update, delete on table public.users to service_role;
grant select, insert, update, delete on table public.users to authenticated;

grant select, insert, update, delete on table public.operators to service_role;

grant select, insert, update, delete on table public.payment_settings to service_role;
grant select, insert, update, delete on table public.channel_tips to service_role;
grant select, insert, update, delete on table public.app_settings to service_role;
grant select, insert, update, delete on table public.channel_profiles to service_role;
grant select, insert, update, delete on table public.customer_accounts to service_role;
grant select, insert, update, delete on table public.bot_runtime to service_role;
grant select, insert, update, delete on table public.web_orders to service_role;

grant usage, select on all sequences in schema public to service_role;
