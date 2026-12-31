alter table cards add column if not exists spend_limit_usd numeric(18, 2);
alter table cards add column if not exists network text;
alter table users add column if not exists promo_dismissed boolean not null default false;
alter table users add column if not exists card_ready_seen boolean not null default false;
