-- Safe to run many times. No emails, no IP addresses, no readable passwords, codes, logins or links.

create table if not exists accounts (
  id serial primary key,
  nick text not null unique,
  pass text not null,
  code_hash text,
  code_mail_until timestamptz,
  prefs jsonb not null,
  prefs_ids jsonb not null default '[]'
);

create table if not exists sessions (
  hash text primary key,
  account_id integer not null references accounts(id) on delete cascade,
  seen timestamptz not null
);
create index if not exists sessions_account on sessions(account_id);

create table if not exists limits (
  key text primary key,
  n integer not null,
  until timestamptz not null
);

create table if not exists progress (
  account_id integer not null references accounts(id) on delete cascade,
  game text not null,
  best_score integer not null default 0,
  best_level integer not null default 0,
  best_row integer not null default 0,
  resume jsonb,
  resume_at double precision not null default 0,
  primary key (account_id, game)
);

create table if not exists finishes (
  account_id integer not null references accounts(id) on delete cascade,
  id uuid not null,
  game text not null,
  level integer not null,
  day date not null,
  at timestamptz not null,
  primary key (account_id, id)
);
create index if not exists finishes_at on finishes(account_id, at);

-- One row per direction: a friendship is two rows.
create table if not exists friends (
  account_id integer not null references accounts(id) on delete cascade,
  friend_id integer not null references accounts(id) on delete cascade,
  primary key (account_id, friend_id)
);

create table if not exists asks (
  from_id integer not null references accounts(id) on delete cascade,
  to_id integer not null references accounts(id) on delete cascade,
  later boolean not null default false,
  primary key (from_id, to_id)
);
create index if not exists asks_to on asks(to_id);

create table if not exists invites (
  hash text primary key,
  account_id integer not null references accounts(id) on delete cascade,
  until timestamptz not null
);

-- Everybody can be in one pair only: the primary key guards it. Both people have a row.
create table if not exists pairs (
  account_id integer primary key references accounts(id) on delete cascade,
  partner_id integer not null unique references accounts(id) on delete cascade,
  color integer not null,
  sign integer not null
);

create table if not exists pair_asks (
  from_id integer not null references accounts(id) on delete cascade,
  to_id integer not null references accounts(id) on delete cascade,
  color integer not null,
  sign integer not null,
  later boolean not null default false,
  primary key (from_id, to_id)
);
create index if not exists pair_asks_to on pair_asks(to_id);
