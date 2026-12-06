-- Run once in Supabase → SQL Editor → Run
-- Edit `trc20_address` here anytime — bot regenerates QR from it automatically.

create table if not exists public.payment_settings (
  id integer primary key default 1 check (id = 1),
  network_label text not null default 'USDT · TRC20',
  trc20_address text not null,
  updated_at timestamptz not null default now()
);

grant select, insert, update, delete on table public.payment_settings to service_role;

insert into public.payment_settings (id, network_label, trc20_address)
values (1, 'USDT · TRC20', 'TMdCP71cviEk6topebWQSrmGe9M44fB3Mz')
on conflict (id) do nothing;

-- Change wallet later:
-- update public.payment_settings
-- set trc20_address = 'TYourRealAddressHere', updated_at = now()
-- where id = 1;
