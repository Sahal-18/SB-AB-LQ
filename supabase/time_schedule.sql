-- Run once on an existing database to switch from token numbers to the time schedule.
begin;

drop trigger if exists bookings_token on bookings;
drop function if exists assign_token();
alter table bookings drop column if exists token;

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

commit;
