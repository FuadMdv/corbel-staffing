-- Corbel Staffing: schedule, people, offers and money.
-- Pay, bill rates and burden live in their own tables. Row level security cannot hide a column,
-- but it can hide a table. A client reads none of them. A worker reads their own agreed minimum and gets the hourly
-- pay of their own offers from my_offer_pay. Bill rates, burden and other people's pay stay with staff.

create extension if not exists btree_gist;

create type app_role as enum ('manager', 'recruiter', 'client', 'worker');
create type job_role as enum ('picker', 'packer', 'loader', 'forklift', 'line', 'sanitation');
create type certificate_kind as enum ('forklift', 'food', 'chemical');
create type seat_outcome as enum ('planned', 'worked', 'no-show', 'unfilled');
create type offer_status as enum ('queued', 'sent', 'accepted', 'declined', 'closed');
create type order_status as enum ('waiting', 'confirmed', 'set aside');

-- ---------- Tables ----------

create table clients (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  contact_name text not null,
  contact_email text not null,
  pays_overtime boolean not null default false
);

create table client_rates (
  client_id uuid not null references clients on delete cascade,
  role job_role not null,
  bill_cents integer not null check (bill_cents > 0),
  pay_cents integer not null check (pay_cents > 0),
  primary key (client_id, role),
  check (bill_cents > pay_cents)
);

create table sites (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients on delete cascade,
  name text not null,
  district text not null,
  east_miles numeric not null,
  north_miles numeric not null,
  bring text not null default ''
);
create index on sites (client_id);

create table workers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  district text not null
);

-- For ranking only. Clients see a name, not where the person lives or how they are rated.
create table worker_details (
  worker_id uuid primary key references workers on delete cascade,
  east_miles numeric not null,
  north_miles numeric not null,
  max_drive_minutes integer not null check (max_drive_minutes between 5 and 180)
);

create table worker_pay_floors (
  worker_id uuid not null references workers on delete cascade,
  role job_role not null,
  pay_cents integer not null check (pay_cents > 0),
  primary key (worker_id, role)
);

create table worker_ratings (
  worker_id uuid not null references workers on delete cascade,
  client_id uuid not null references clients on delete cascade,
  rating numeric(2, 1) not null check (rating between 1 and 5),
  primary key (worker_id, client_id)
);

create table certificates (
  worker_id uuid not null references workers on delete cascade,
  kind certificate_kind not null,
  expires date not null,
  primary key (worker_id, kind)
);

create table do_not_return (
  client_id uuid not null references clients on delete cascade,
  worker_id uuid not null references workers on delete cascade,
  reason text not null check (length(trim(reason)) >= 3),
  since date not null,
  primary key (client_id, worker_id)
);

create table profiles (
  user_id uuid primary key,
  role app_role not null,
  worker_id uuid references workers,
  check ((role = 'worker') = (worker_id is not null))
);

create table supervisor_sites (
  user_id uuid not null references profiles on delete cascade,
  site_id uuid not null references sites on delete cascade,
  primary key (user_id, site_id)
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients,
  sender text not null,
  subject text not null,
  body text not null,
  received_at timestamp not null,
  status order_status not null default 'waiting',
  lines jsonb not null default '[]',
  total_people integer check (total_people > 0),
  notes text[] not null default '{}'
);

-- Wall-clock times in Atlanta, as people write them on a schedule.
create table shifts (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references sites,
  order_id uuid references orders,
  role job_role not null,
  period tsrange not null check (not isempty(period) and not lower_inf(period) and not upper_inf(period)),
  break_minutes integer not null default 30 check (break_minutes between 0 and 120),
  unique (id, period)
);
create index on shifts (site_id);
create index on shifts using gist (period);

create table seats (
  id uuid primary key default gen_random_uuid(),
  shift_id uuid not null,
  -- A copy of the shift's hours, kept equal by the foreign key, so the rule below can use it.
  period tsrange not null,
  worker_id uuid references workers,
  outcome seat_outcome not null default 'planned',
  hours_approved boolean not null default false,
  foreign key (shift_id, period) references shifts (id, period) on update cascade on delete cascade,
  constraint one_place_at_a_time exclude using gist (worker_id with =, period with &&),
  check (not hours_approved or outcome = 'worked'),
  check (outcome <> 'worked' or worker_id is not null)
);
create index on seats (shift_id);
create index on seats (worker_id);

create table offers (
  id uuid primary key default gen_random_uuid(),
  token uuid not null unique default gen_random_uuid(),
  seat_id uuid not null references seats on delete cascade,
  worker_id uuid not null references workers,
  position integer not null check (position between 1 and 5),
  status offer_status not null default 'queued',
  sent_at timestamp,
  answered_at timestamp,
  reply jsonb,
  check (status = 'queued' or status = 'closed' or sent_at is not null)
);
create index on offers (seat_id);
create index on offers (worker_id);
create unique index one_yes_per_seat on offers (seat_id) where status = 'accepted';

-- ---------- Taking a seat ----------

-- The first yes wins. The row lock makes a second yes wait, and then find the seat taken.
-- The app checks certificates, rest and hours before it calls this.
create function take_seat(p_offer uuid, p_at timestamp) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_offer offers;
  v_seat seats;
begin
  select * into v_offer from offers where id = p_offer;
  if not found then return false; end if;
  select * into v_seat from seats where id = v_offer.seat_id for update;
  -- Read the offer again: it may have been closed while we waited for the lock.
  select * into v_offer from offers where id = p_offer;
  if v_seat.worker_id = v_offer.worker_id and v_offer.status = 'accepted' then return true; end if;
  if v_seat.worker_id is not null or v_offer.status <> 'sent' then return false; end if;

  update seats set worker_id = v_offer.worker_id where id = v_seat.id;
  update offers set status = 'accepted', answered_at = p_at where id = p_offer;
  update offers set status = 'closed' where seat_id = v_seat.id and id <> p_offer and status in ('sent', 'queued');
  return true;
exception
  when exclusion_violation then return false; -- already working at that time
end $$;

-- ---------- Who sees what ----------

create function my_role() returns app_role language sql stable security definer set search_path = public as
  $$ select role from profiles where user_id = auth.uid() $$;
create function is_staff() returns boolean language sql stable security definer set search_path = public as
  $$ select coalesce(my_role() in ('manager', 'recruiter'), false) $$;
create function my_worker_id() returns uuid language sql stable security definer set search_path = public as
  $$ select worker_id from profiles where user_id = auth.uid() $$;
create function supervises(p_site uuid) returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from supervisor_sites s join profiles p using (user_id) where s.user_id = auth.uid() and p.role = 'client' and s.site_id = p_site) $$;
create function works_at_my_site(p_worker uuid) returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from seats join shifts on shifts.id = seats.shift_id where seats.worker_id = p_worker and supervises(shifts.site_id)) $$;
create function my_shift(p_shift uuid) returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from seats where shift_id = p_shift and worker_id = my_worker_id())
         or exists (select 1 from offers join seats on seats.id = offers.seat_id where seats.shift_id = p_shift and offers.worker_id = my_worker_id() and offers.sent_at is not null) $$;

do $$
declare t text;
begin
  foreach t in array array['clients', 'client_rates', 'sites', 'workers', 'worker_details', 'worker_pay_floors', 'worker_ratings', 'certificates',
                           'do_not_return', 'profiles', 'supervisor_sites', 'orders', 'shifts', 'seats', 'offers'] loop
    execute format('alter table %I enable row level security', t);
    execute format('grant select on %I to authenticated', t);
  end loop;
  -- Staff work with everything except accounts, which are managed on the server.
  foreach t in array array['clients', 'client_rates', 'sites', 'workers', 'worker_details', 'worker_pay_floors', 'worker_ratings', 'certificates',
                           'do_not_return', 'orders', 'shifts', 'seats', 'offers'] loop
    execute format('grant insert, update, delete on %I to authenticated', t);
    execute format('create policy staff_all on %I for all to authenticated using (is_staff()) with check (is_staff())', t);
  end loop;
end $$;

create policy own_profile on profiles for select to authenticated using (user_id = auth.uid());
create policy own_supervision on supervisor_sites for select to authenticated using (user_id = auth.uid());

create policy client_sites on sites for select to authenticated using (supervises(id));
create policy client_shifts on shifts for select to authenticated using (supervises(site_id));
create policy client_seats on seats for select to authenticated using (exists (select 1 from shifts where shifts.id = shift_id and supervises(shifts.site_id)));
create policy client_people on workers for select to authenticated using (works_at_my_site(id));

create policy worker_self on workers for select to authenticated using (id = my_worker_id());
create policy worker_certificates on certificates for select to authenticated using (worker_id = my_worker_id());
create policy worker_own_floor on worker_pay_floors for select to authenticated using (worker_id = my_worker_id());
create policy worker_offers on offers for select to authenticated using (worker_id = my_worker_id() and sent_at is not null);
create policy worker_shifts on shifts for select to authenticated using (my_shift(id));
create policy worker_seats on seats for select to authenticated using (worker_id = my_worker_id());

-- client_rates holds the bill rate beside the pay, so workers cannot read it. This returns one number, the hourly pay
-- in cents for an offer that was sent to the person asking, and null for any other offer.
create function my_offer_pay(p_offer uuid) returns integer
language sql stable security definer set search_path = public as $$
  select greatest(r.pay_cents, coalesce(f.pay_cents, 0))
    from offers o
    join seats on seats.id = o.seat_id
    join shifts on shifts.id = seats.shift_id
    join sites on sites.id = shifts.site_id
    join client_rates r on r.client_id = sites.client_id and r.role = shifts.role
    left join worker_pay_floors f on f.worker_id = o.worker_id and f.role = shifts.role
   where o.id = p_offer and o.worker_id = my_worker_id() and o.sent_at is not null
$$;

-- Supervisors approve hours through this function, so they cannot change anything else about a seat.
create function approve_hours(p_site uuid, p_day date) returns integer
language plpgsql security definer set search_path = public as $$
declare v_count integer;
begin
  if not supervises(p_site) then raise exception 'not your site' using errcode = '42501'; end if;
  update seats set hours_approved = true from shifts
   where shifts.id = seats.shift_id and shifts.site_id = p_site and lower(shifts.period)::date = p_day
     and seats.outcome = 'worked' and not seats.hours_approved;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- take_seat is for the server only: the app checks the rules first.
revoke execute on function take_seat(uuid, timestamp) from public;
revoke execute on function approve_hours(uuid, date) from public;
revoke execute on function my_offer_pay(uuid) from public;
grant execute on function my_offer_pay(uuid) to authenticated;
grant execute on function approve_hours(uuid, date) to authenticated;
