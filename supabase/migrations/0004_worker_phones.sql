-- Numbers for text messages. They are apart from the rest of a worker, because no screen needs them.
create table worker_phones (
  worker_id uuid primary key references workers on delete cascade,
  phone text not null unique check (phone ~ '^\+[1-9][0-9]{7,14}$')  -- with the country code and without spaces
);

-- Only the server reads this table: there are no policies and no grants.
alter table worker_phones enable row level security;
revoke all on worker_phones from anon, authenticated;
