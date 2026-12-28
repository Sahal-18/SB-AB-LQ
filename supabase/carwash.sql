begin;

create table staff (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  name text not null check (trim(name) <> ''),
  active boolean not null default true
);

alter table bookings add column staff_id uuid references staff,
  add column booked_start timestamptz;
insert into staff (business_id, name)
  select id, 'Washer 1' from businesses where type = 'carwash';
update bookings b set staff_id = s.id from staff s where s.business_id = b.business_id;

do $$ declare c text; begin
  for c in select conname from pg_constraint
    where conrelid = 'public.bookings'::regclass and contype = 'x'
  loop execute format('alter table bookings drop constraint %I', c); end loop;
end $$;

alter table bookings add constraint no_overlap exclude using gist (
  (coalesce(staff_id, business_id)) with =, tstzrange(starts_at, ends_at) with &&
) where (status not in ('cancelled','no_show')) deferrable initially immediate;

create function carwash_rules() returns trigger
language plpgsql security definer set search_path = public as $$
declare shop businesses; mins int; s timestamp; e timestamp;
begin
  select * into shop from businesses where id = new.business_id;
  if shop.type <> 'carwash' then return new; end if;
  perform pg_advisory_xact_lock(hashtext(new.business_id::text));
  select duration_min into mins from services
    where id = new.service_id and business_id = new.business_id;
  if mins is null then raise exception 'Unknown service'; end if;
  new.ends_at := new.starts_at + make_interval(mins => mins);
  s := new.starts_at at time zone 'Asia/Kolkata';
  e := new.ends_at at time zone 'Asia/Kolkata';
  if new.starts_at < now() then raise exception 'That time has passed'; end if;
  if s::time < shop.open_time or e > s::date + shop.close_time then
    raise exception 'Outside opening hours'; end if;
  if s < s::date + time '14:00' and e > s::date + time '13:00' then
    raise exception 'Closed for break from 1 to 2'; end if;
  if new.staff_id is null then
    select id into new.staff_id from staff w
    where w.business_id = new.business_id and w.active and not exists (
      select 1 from bookings b where b.staff_id = w.id
        and b.status not in ('cancelled','no_show')
        and tstzrange(b.starts_at, b.ends_at) && tstzrange(new.starts_at, new.ends_at))
    order by w.name limit 1;
    if new.staff_id is null then
      raise exception 'No washer is free' using errcode = '23P01'; end if;
  elsif not exists (select 1 from staff
      where id = new.staff_id and business_id = new.business_id and active) then
    raise exception 'Washer not available';
  end if;
  return new;
end $$;
create trigger carwash_rules before insert on bookings
  for each row execute function carwash_rules();

create function first_washer() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.type = 'carwash' then
    insert into staff (business_id, name) values (new.id, 'Washer 1');
  end if;
  return new;
end $$;
create trigger first_washer after insert on businesses
  for each row execute function first_washer();

create function wash_action(p_booking uuid, p_action text) returns void
language plpgsql security definer set search_path = public as $$
declare b bookings; n bookings; d date; prev_end timestamptz; new_s timestamptz; len interval;
begin
  select * into b from bookings where id = p_booking;
  if b.id is null or not owns_business(b.business_id) then raise exception 'Not allowed'; end if;
  perform pg_advisory_xact_lock(hashtext(b.business_id::text));
  select * into b from bookings where id = p_booking for update;
  d := (b.starts_at at time zone 'Asia/Kolkata')::date;

  if p_action = 'start' and b.status = 'booked' then
    if exists (select 1 from bookings where staff_id = b.staff_id and status = 'serving'
        and (starts_at at time zone 'Asia/Kolkata')::date = d) then
      raise exception 'Finish the current car first'; end if;
    update bookings set status = 'serving' where id = b.id;
  elsif p_action = 'finish' and b.status = 'serving' then
    update bookings set status = 'done',
      ends_at = least(ends_at, greatest(now(), starts_at + interval '1 minute'))
      where id = b.id;
  elsif p_action = 'no_show' and b.status = 'booked' and now() >= b.starts_at then
    update bookings set status = 'no_show' where id = b.id;
  elsif p_action = 'delay' and b.status in ('booked','serving') then
    set constraints no_overlap deferred;
    prev_end := greatest(b.ends_at, now()) + interval '10 minutes';
    update bookings set ends_at = prev_end where id = b.id;
    for n in select * from bookings where staff_id = b.staff_id and status = 'booked'
        and id <> b.id and starts_at >= b.starts_at
        and (starts_at at time zone 'Asia/Kolkata')::date = d order by starts_at
    loop
      exit when n.starts_at >= prev_end;
      len := n.ends_at - n.starts_at;
      new_s := prev_end;
      if new_s < (d + time '14:00') at time zone 'Asia/Kolkata'
         and new_s + len > (d + time '13:00') at time zone 'Asia/Kolkata' then
        new_s := (d + time '14:00') at time zone 'Asia/Kolkata';
      end if;
      update bookings set booked_start = coalesce(booked_start, starts_at),
        starts_at = new_s, ends_at = new_s + len where id = n.id;
      prev_end := new_s + len;
    end loop;
  else
    raise exception 'That action is not allowed now';
  end if;
end $$;

alter table staff enable row level security;
create policy read_staff on staff for select using (true);
create policy add_staff on staff for insert to authenticated
  with check (owns_business(business_id));
create policy edit_staff on staff for update to authenticated
  using (owns_business(business_id)) with check (owns_business(business_id));
grant select on staff to anon, authenticated;
grant insert, update on staff to authenticated;
revoke execute on function wash_action from public, anon;
grant execute on function wash_action to authenticated;

commit;