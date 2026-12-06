-- ============================================================
-- Wipe customer data for a clean start. Safe to re-run.
-- KEEPS: operators (admin login), payment_settings (wallet), app_settings
-- ============================================================

truncate table public.channel_tips restart identity cascade;
truncate table public.customer_accounts restart identity cascade;
truncate table public.web_orders restart identity cascade;
truncate table public.users restart identity cascade;

-- Optional: reset tip/feature defaults
update public.app_settings
set
  tip_teaser = '🔐',
  tip_button_prefix = '🔥',
  tip_button_fallback = 'Open',
  tip_ttl_hours = 48,
  tip_auto_label = true,
  feature_ephemeral = true,
  feature_ai_rewrite = false,
  updated_at = now()
where id = 1;
