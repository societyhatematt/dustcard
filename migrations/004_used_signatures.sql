create table if not exists used_signatures (
  signature text primary key,
  wallet text not null,
  created_at timestamptz not null default now()
);

create index if not exists used_signatures_wallet_idx on used_signatures (wallet);
