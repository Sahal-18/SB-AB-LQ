-- Run once on an existing database to switch from token numbers to the time schedule.
begin;

drop trigger if exists bookings_token on bookings;
drop function if exists assign_token();
alter table bookings drop column if exists token;

alter table bookings add column if not exists delay_min int not null default 0;
alter table bookings add column if not exists extra_min int not null default 0;
alter table bookings add column if not exists delay_notice boolean not null default false;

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

  -- Take the same lock as call_next before locking rows to avoid deadlocks.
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

  -- Delay waiting bookings for the same business/day so their expected time shifts.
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
