create table if not exists users (
  wallet text primary key,
  email text,
  phone text,
  display_name text,
  auto_sweep boolean not null default true,
  jar_usd numeric(18, 6) not null default 0,
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists cards (
  id text primary key,
  wallet text not null references users(wallet),
  client_ref text not null,
  status text not null,
  last4 text,
  expiry text,
  balance_usd numeric(18, 6) not null default 0,
  activation_pending boolean not null default false,
  frozen boolean not null default false,
  first_topup_done boolean not null default false,
  livemode boolean not null default false,
  wallet_method text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists cards_wallet_idx on cards (wallet);

create table if not exists activity (
  id text primary key,
  wallet text not null,
  kind text not null,
  title text not null,
  detail text,
  amount_usd numeric(18, 6),
  amount_sol numeric(18, 9),
  meta jsonb,
  created_at timestamptz not null default now()
);

create index if not exists activity_wallet_idx on activity (wallet, created_at desc);

create table if not exists sweeps (
  id text primary key,
  wallet text not null,
  token_count integer not null,
  usd numeric(18, 6) not null,
  rent_sol numeric(18, 9) not null default 0,
  signatures jsonb,
  created_at timestamptz not null default now()
);

create index if not exists sweeps_wallet_idx on sweeps (wallet);

create table if not exists webhook_events (
  id text primary key,
  type text not null,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists auth_challenges (
  wallet text primary key,
  nonce text not null,
  message text not null,
  expires_at timestamptz not null
);

create table if not exists sessions (
  token_hash text primary key,
  wallet text not null,
  demo boolean not null default false,
  expires_at timestamptz not null
);

create table if not exists mock_vibed (
  key text primary key,
  value jsonb not null
);

create table if not exists app_secrets (
  name text primary key,
  value text not null
);
