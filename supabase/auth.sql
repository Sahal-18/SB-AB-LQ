begin;

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  role text not null default 'user' check (role in ('user','shop','admin')),
  full_name text not null default '',
  phone text not null default ''
);
insert into profiles (id) select id from auth.users;

alter table businesses
  add column owner_id uuid unique references auth.users on delete set null,
  add column address text,
  add column phone text,
  add column status text not null default 'approved'
    check (status in ('pending','approved','rejected'));

create function on_signup() returns trigger
language plpgsql security definer set search_path = public as $$
declare m jsonb := new.raw_user_meta_data;
begin
  insert into profiles values (new.id,
    case when m->>'role' = 'shop' then 'shop' else 'user' end,
    coalesce(m->>'full_name',''), coalesce(m->>'phone',''));
  if m->>'role' = 'shop' then
    insert into businesses (owner_id, name, type, city, lat, lng, address, phone, status)
    values (new.id, m->>'shop_name', m->>'type', m->>'city',
      (m->>'lat')::float8, (m->>'lng')::float8, m->>'address', m->>'phone', 'pending');
  end if;
  return new;
end $$;
create trigger signup after insert on auth.users
  for each row execute function on_signup();

create function is_admin() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and role = 'admin') $$;

create function owns_business(b uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from businesses
   where id = b and owner_id = auth.uid() and status = 'approved') $$;

alter table profiles enable row level security;
create policy own_profile on profiles for select using (id = auth.uid() or is_admin());
grant select on profiles to authenticated;

drop policy "read businesses" on businesses;
create policy "read businesses" on businesses for select
  using (status = 'approved' or owner_id = auth.uid() or is_admin());
create policy admin_approve on businesses for update to authenticated
  using (is_admin()) with check (is_admin());

drop policy "edit bookings" on bookings;
create policy "edit bookings" on bookings for update to authenticated
  using (owns_business(business_id)) with check (owns_business(business_id));
drop policy "add bookings" on bookings;
create policy "add bookings" on bookings for insert with check (status = 'booked');



alter table bookings
  add column if not exists delay_min int not null default 0,
  add column if not exists extra_min int not null default 0,
  add column if not exists delay_notice boolean not null default false;

create or replace function call_next(p_business uuid, p_expected uuid)
returns void language plpgsql as $$
declare
  cur uuid;
  d date := (now() at time zone 'Asia/Kolkata')::date;
begin
  perform pg_advisory_xact_lock(hashtext(p_business::text));
  select id into cur from bookings where business_id = p_business and status = 'serving'
    and (starts_at at time zone 'Asia/Kolkata')::date = d limit 1;
  if cur is distinct from p_expected then return; end if;
  update bookings set status = 'done' where id = cur;
  update bookings set status = 'serving' where id =
    (select id from bookings where business_id = p_business and status = 'booked'
       and (starts_at at time zone 'Asia/Kolkata')::date = d order by starts_at limit 1);
end $$;

create or replace function add_delay(p_booking uuid, p_minutes int)
returns void language plpgsql as $$
declare
  b record;
  biz uuid;
  d date;
begin
  if p_minutes is null or p_minutes <= 0 then
    raise exception 'p_minutes must be positive';
  end if;

  select business_id into biz from bookings where id = p_booking;
  if not found then
    raise exception 'Booking not found';
  end if;

  perform pg_advisory_xact_lock(hashtext(biz::text));

  select id, business_id, starts_at, status
    into b
    from bookings
    where id = p_booking
    for update;

  if b.status <> 'serving' then
    raise exception 'Only the current serving booking can be delayed';
  end if;

  d := (b.starts_at at time zone 'Asia/Kolkata')::date;

  update bookings
    set extra_min = coalesce(extra_min, 0) + p_minutes
    where id = b.id;

  update bookings
    set delay_min = coalesce(delay_min, 0) + p_minutes,
        delay_notice = true,
        updated_at = now()
    where business_id = b.business_id
      and status = 'booked'
      and (starts_at at time zone 'Asia/Kolkata')::date = d;
end $$;

grant execute on function call_next(uuid, uuid) to anon, authenticated;
grant execute on function add_delay(uuid, int) to anon, authenticated;

commit;