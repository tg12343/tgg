-- Customer portal logins (issued after admin approves payment).
create table if not exists customer_accounts (
  id bigserial primary key,
  telegram_id bigint not null unique references users(telegram_id) on delete cascade,
  username text not null unique,
  password text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists customer_accounts_username_idx on customer_accounts(username);
grant select, insert, update, delete on table public.customer_accounts to service_role;
grant usage, select on sequence customer_accounts_id_seq to service_role;
