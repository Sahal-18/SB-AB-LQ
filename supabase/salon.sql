begin;

alter table bookings
  add column if not exists user_id uuid default auth.uid(),
  add column if not exists booked_start timestamptz,
  add column if not exists shop_message text,
  add column if not exists offered_start timestamptz,
  add column if not exists offer_expires timestamptz;

create table if not exists staff_services (
  staff_id uuid references staff on delete cascade,
  service_id uuid references services on delete cascade,
  primary key (staff_id, service_id)
);

insert into staff (business_id, name)
  select id, 'Stylist 1' from businesses b where type = 'salon'
  and not exists (select 1 from staff s where s.business_id = b.id);
insert into staff_services
  select s.id, v.id from staff s join services v using (business_id) on conflict do nothing;
update bookings k set staff_id = (select s.id from staff s
    where s.business_id = k.business_id order by s.name limit 1)
  from businesses b where b.id = k.business_id and b.type = 'salon'
  and k.staff_id is null and k.status <> 'no_show';

create or replace function link_skills() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into staff_services
    select s.id, v.id from staff s join services v using (business_id)
    where case when tg_table_name = 'staff' then s.id = new.id else v.id = new.id end
    on conflict do nothing;
  return new;
end $$;
drop trigger if exists link_staff on staff;
create trigger link_staff after insert on staff for each row execute function link_skills();
drop trigger if exists link_service on services;
create trigger link_service after insert on services for each row execute function link_skills();

create or replace function first_washer() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.type in ('carwash','salon') then
    insert into staff (business_id, name)
    values (new.id, case when new.type = 'salon' then 'Stylist 1' else 'Washer 1' end);
  end if;
  return new;
end $$;

create or replace function carwash_rules() returns trigger
language plpgsql security definer set search_path = public as $$
declare shop businesses; mins int; s timestamp; e timestamp;
begin
  select * into shop from businesses where id = new.business_id;
  if shop.type not in ('carwash','salon') then return new; end if;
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
  select w.id into new.staff_id from staff w
  where w.business_id = new.business_id and w.active
    and (shop.type = 'carwash' or exists (select 1 from staff_services k
      where k.staff_id = w.id and k.service_id = new.service_id))
    and not exists (select 1 from bookings b where b.staff_id = w.id
      and b.status not in ('cancelled','no_show')
      and tstzrange(b.starts_at, b.ends_at) && tstzrange(new.starts_at, new.ends_at))
  order by (select count(*) from staff_services k where k.staff_id = w.id), w.name limit 1;
  if new.staff_id is null then
    raise exception 'No one is free' using errcode = '23P01'; end if;
  return new;
end $$;

create or replace function one_per_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select type from businesses where id = new.business_id) not in ('carwash','salon') then
    return new;
  end if;
  if auth.uid() is null then raise exception 'Please sign in to book'; end if;
  new.user_id := auth.uid();
  if exists (select 1 from bookings b
      where b.business_id = new.business_id and b.user_id = new.user_id
        and b.status not in ('cancelled','no_show')
        and tstzrange(b.starts_at, b.ends_at) && tstzrange(new.starts_at, new.ends_at)) then
    raise exception 'You already have a booking at this time';
  end if;
  return new;
end $$;
drop trigger if exists one_per_user on bookings;
create trigger one_per_user before insert on bookings
  for each row execute function one_per_user();

create or replace function make_offer(p_booking uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare b bookings; s timestamptz; len interval; l timestamp; shop businesses;
begin
  select * into b from bookings where id = p_booking;
  select * into shop from businesses where id = b.business_id;
  s := to_timestamp(ceil(extract(epoch from now() + interval '10 minutes') / 300) * 300);
  len := b.ends_at - b.starts_at;
  l := s at time zone 'Asia/Kolkata';
  if b.status <> 'booked' or b.starts_at - s < interval '15 minutes'
     or l::time < shop.open_time
     or (l < l::date + time '14:00' and l + len > l::date + time '13:00')
     or exists (select 1 from bookings x where x.staff_id = b.staff_id and x.id <> b.id
        and x.status not in ('cancelled','no_show','done')
        and tstzrange(x.starts_at, x.ends_at) && tstzrange(s, s + len))
  then return false; end if;
  update bookings set offered_start = s, offer_expires = now() + interval '5 minutes',
    shop_message = 'We are free early. You can come sooner if you like.' where id = b.id;
  return true;
end $$;
revoke execute on function make_offer from public, anon, authenticated;

create or replace function accept_early(p_booking uuid) returns void
language plpgsql security definer set search_path = public as $$
declare b bookings;
begin
  select * into b from bookings where id = p_booking for update;
  if b.user_id is null or b.user_id is distinct from auth.uid() then
    raise exception 'Not your booking'; end if;
  if b.status <> 'booked' or b.offer_expires is null or b.offer_expires < now() then
    raise exception 'This offer has expired'; end if;
  update bookings set starts_at = offered_start,
    ends_at = offered_start + (ends_at - starts_at),
    offered_start = null, offer_expires = null,
    shop_message = 'Your new time is confirmed.' where id = b.id;
end $$;
revoke execute on function accept_early from public, anon;
grant execute on function accept_early to authenticated;

create or replace function wash_action(p_booking uuid, p_action text) returns void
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
      raise exception 'Finish the current customer first'; end if;
    update bookings set status = 'serving', shop_message = null,
      offered_start = null, offer_expires = null where id = b.id;
  elsif p_action = 'finish' and b.status = 'serving' then
    update bookings set status = 'done',
      ends_at = least(ends_at, greatest(now(), starts_at + interval '1 minute'))
      where id = b.id;
    select * into n from bookings where staff_id = b.staff_id and status = 'booked'
      and starts_at > now() and (starts_at at time zone 'Asia/Kolkata')::date = d
      order by starts_at limit 1;
    if n.id is not null then perform make_offer(n.id); end if;
  elsif p_action = 'offer' then
    if not make_offer(b.id) then raise exception 'No earlier time is free'; end if;
  elsif p_action = 'no_show' and b.status = 'booked' and now() >= b.starts_at then
    update bookings set status = 'no_show' where id = b.id;
  elsif p_action = 'delay' and b.status in ('booked','serving') then
    set constraints no_overlap deferred;
    prev_end := greatest(b.ends_at, now()) + interval '10 minutes';
    update bookings set ends_at = prev_end,
      shop_message = 'Your visit will finish about 10 minutes later.' where id = b.id;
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
        starts_at = new_s, ends_at = new_s + len, offered_start = null, offer_expires = null,
        shop_message = 'We are running late. Your time has moved.' where id = n.id;
      prev_end := new_s + len;
    end loop;
  else
    raise exception 'That action is not allowed now';
  end if;
end $$;

alter table staff_services enable row level security;
drop policy if exists read_skills on staff_services;
create policy read_skills on staff_services for select using (true);
drop policy if exists edit_skills on staff_services;
create policy edit_skills on staff_services for all to authenticated
  using (exists (select 1 from staff s where s.id = staff_id and owns_business(s.business_id)))
  with check (exists (select 1 from staff s join services v using (business_id)
    where s.id = staff_id and v.id = service_id and owns_business(s.business_id)));
grant select on staff_services to anon, authenticated;
grant insert, delete on staff_services to authenticated;

commit;
notify pgrst, 'reload schema';