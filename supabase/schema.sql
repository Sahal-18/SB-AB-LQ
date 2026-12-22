create extension if not exists btree_gist;

create table businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in ('salon','clinic','carwash')),
  city text not null,
  lat double precision not null,
  lng double precision not null,
  open_time time not null default '09:00',
  close_time time not null default '18:00'
);

create table services (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  name text not null,
  duration_min int not null check (duration_min > 0),
  price numeric(10,2) not null check (price >= 0)
);

create table bookings (
  id uuid primary key default gen_random_uuid(),  -- client may send its own (offline)
  business_id uuid not null references businesses,
  service_id uuid not null references services,
  customer_name text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  token int,
  status text not null default 'booked'
    check (status in ('booked','serving','done','no_show','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- blocks double booking: no overlapping times at one business
  exclude using gist (business_id with =, tstzrange(starts_at, ends_at) with &&)
    where (status <> 'cancelled')
);

-- server timestamp for last-write-wins
create function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger bookings_touch before insert or update on bookings
  for each row execute function touch_updated_at();

-- token number per business per day (India time)
create function assign_token() returns trigger language plpgsql as $$
declare d date := (new.starts_at at time zone 'Asia/Kolkata')::date;
begin
  perform pg_advisory_xact_lock(hashtext(new.business_id::text || d::text));
  select coalesce(max(token), 0) + 1 into new.token from bookings
   where business_id = new.business_id
     and (starts_at at time zone 'Asia/Kolkata')::date = d;
  return new;
end $$;
create trigger bookings_token before insert on bookings
  for each row execute function assign_token();

-- DEMO ONLY: anyone with the anon key can read and change bookings
alter table businesses enable row level security;
alter table services enable row level security;
alter table bookings enable row level security;
create policy "read businesses" on businesses for select using (true);
create policy "read services" on services for select using (true);
create policy "read bookings" on bookings for select using (true);
create policy "add bookings" on bookings for insert with check (true);
create policy "edit bookings" on bookings for update using (true) with check (true);
grant select on businesses, services to anon;
grant select, insert, update on bookings to anon;

alter publication supabase_realtime add table bookings;