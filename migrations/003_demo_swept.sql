create table if not exists demo_swept (
  wallet text not null,
  mint text not null,
  primary key (wallet, mint)
);
