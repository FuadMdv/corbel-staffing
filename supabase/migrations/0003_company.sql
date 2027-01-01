-- What an agency needs to work on these tables every day: names for the people who sign in, the order of rows, sign-in.

alter table profiles
  add column name text not null check (length(trim(name)) >= 2),
  add column title text;

-- The order in which rows were added. The app reads them back in it.
alter table clients add column seq bigint generated always as identity;
alter table client_rates add column seq bigint generated always as identity;
alter table sites add column seq bigint generated always as identity;
alter table workers add column seq bigint generated always as identity;
alter table worker_details add column seq bigint generated always as identity;
alter table worker_pay_floors add column seq bigint generated always as identity;
alter table worker_ratings add column seq bigint generated always as identity;
alter table certificates add column seq bigint generated always as identity;
alter table do_not_return add column seq bigint generated always as identity;
alter table orders add column seq bigint generated always as identity;
alter table shifts add column seq bigint generated always as identity;
alter table seats add column seq bigint generated always as identity;
alter table offers add column seq bigint generated always as identity;

-- ---------- Sign-in ----------

create table accounts (
  person_id uuid primary key references profiles on delete cascade,
  email text not null unique check (email = lower(email) and email like '%_@_%'),
  password_hash text not null,               -- scrypt, with a salt of its own
  failed_tries integer not null default 0 check (failed_tries >= 0),
  locked_until timestamptz
);

create table sessions (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'), -- the token itself is only in the browser
  person_id uuid not null references accounts on delete cascade,
  expires_at timestamptz not null
);
create index on sessions (person_id);

-- Only the server reads these: there are no policies and no grants.
alter table accounts enable row level security;
alter table sessions enable row level security;
revoke all on accounts, sessions from anon, authenticated;
