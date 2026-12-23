-- ===== Cancellation cut-off =====
alter table businesses add column if not exists cancel_cutoff_min int not null default 60;

create or replace function check_cancel_cutoff() returns trigger
language plpgsql security definer set search_path = public as $$
declare b businesses;
begin
  select * into b from businesses where id = old.business_id;
  -- applies to app users; the shop owner and the dashboard are not limited
  if auth.role() in ('anon','authenticated') and auth.uid() is distinct from b.owner_id
     and now() > old.starts_at - make_interval(mins => b.cancel_cutoff_min) then
    raise exception 'Cancellation closed % minutes before the slot', b.cancel_cutoff_min;
  end if;
  return new;
end $$;

drop trigger if exists bookings_cutoff on bookings;
create trigger bookings_cutoff before update on bookings for each row
  when (old.status = 'booked' and new.status = 'cancelled')
  execute function check_cancel_cutoff();

-- ===== Push reminders =====
create extension if not exists pg_cron;
create extension if not exists pg_net;

alter table bookings add column if not exists reminded_at timestamptz;
alter table bookings add column if not exists next_notified_at timestamptz;

create table if not exists push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references auth.users on delete cascade,
  subscription jsonb not null
);
alter table push_subscriptions enable row level security;  -- no direct access

create or replace function save_push(sub jsonb) returns void
language sql security definer set search_path = public as $$
  insert into push_subscriptions (endpoint, user_id, subscription)
  values (sub->>'endpoint', auth.uid(), sub)
  on conflict (endpoint) do update set user_id = auth.uid(), subscription = sub;
$$;
revoke execute on function save_push(jsonb) from public, anon;
grant execute on function save_push(jsonb) to authenticated;

-- Replace BOTH placeholders before running
create or replace function call_reminders() returns void
language sql security definer set search_path = public as $$
  select net.http_post(
    url := 'https://fpuczzamjayuihhbszgq.supabase.co',
    headers := jsonb_build_object('x-reminder-secret', '447613d8358bef1f3fd332d3d2e5f5a95ceb1a5e3fb73793'),
    body := '{}'::jsonb);
$$;
revoke execute on function call_reminders() from public, anon, authenticated;

-- every minute, for the 1-hour reminder
select cron.schedule('send-reminders', '* * * * *', 'select call_reminders()');

-- at once when staff change a status, for "You're next"
create or replace function on_queue_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin perform call_reminders(); return new; end $$;

drop trigger if exists bookings_queue_push on bookings;
create trigger bookings_queue_push after update of status on bookings for each row
  when (old.status is distinct from new.status) execute function on_queue_change();
