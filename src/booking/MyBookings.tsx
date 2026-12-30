import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { getMyBookings, markBookingSynced, type MyBooking } from '../lib/myBookings';
import CancelButton from './CancelButton';
import RescheduleButton from './RescheduleButton';
interface Row { id: string; status: string; starts_at: string; ends_at: string; delay_min?: number | null }

interface Saved {
  id: string; business_id: string; starts_at: string; ends_at: string; status: string; customer_name: string;
  delay_min?: number | null;
  businesses: { name: string }; services: { name: string };
}

type Item = MyBooking & { status: string; customerName: string; endsAt?: string; delayMin?: number };

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const after = (iso: string, delay = 0) => new Date(Date.parse(iso) + delay * 60000).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

// past once cancelled, done, missed, or the slot's end time has gone
const isPast = (b: Item) =>
  ['done', 'no_show', 'cancelled'].includes(b.status) ||
  Date.now() >= (b.endsAt ? Date.parse(b.endsAt) : Date.parse(b.starts_at) + 3600000);

// re-draw as the clock moves
function useClock() {
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((n) => n + 1), 15000);
    return () => clearInterval(timer);
  }, []);
}

function Queue({ mine }: { mine: MyBooking }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState('');
  useClock();

  useEffect(() => {
    let live = true;
    async function load() {
      if (!navigator.onLine) {
        if (live) setError('You are offline. The queue will update when you reconnect.');
        return;
      }
      const start = new Date(mine.starts_at);
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      const { data, error } = await supabase.from('bookings')
        .select('id, status, starts_at, ends_at, delay_min')
        .eq('business_id', mine.business_id)
        .gte('starts_at', start.toISOString()).lt('starts_at', end.toISOString())
        .order('starts_at');
      if (!live) return;
      setError(error ? 'Could not update. Check your connection.' : '');
      if (data) {
        setRows(data as Row[]);
        const me = (data as Row[]).find((r) => r.id === mine.id);
        if (me) markBookingSynced(mine.id, me.status);
      }
    }
    const channel = supabase.channel(`queue-${mine.id}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'bookings', filter: `business_id=eq.${mine.business_id}` },
        load)
      .subscribe((status) => { if (status === 'SUBSCRIBED') load(); });
    load();
    window.addEventListener('online', load);
    return () => {
      live = false;
      window.removeEventListener('online', load);
      supabase.removeChannel(channel);
    };
  }, [mine]);

  const unsynced = mine.queued;
  const me = rows?.find((r) => r.id === mine.id);

  if (!me && unsynced) {
    return (
      <>
        <p className="sb-card" role="status">Saved on this device and waiting to sync. It will appear here once it is sent.</p>
        <p role="alert">{error}</p>
      </>
    );
  }
  if (!rows) return <p role="status">{error || 'Loading...'}</p>;

  const serving = rows.find((r) => r.status === 'serving');
  const today = new Date(mine.starts_at).toDateString() === new Date().toDateString();
  const upcoming = me?.status === 'booked' && Date.parse(me.starts_at) > Date.now();
  const delay = me?.status === 'booked' ? (me.delay_min ?? 0) : 0;

  let text = 'This booking no longer exists.';
  if (me?.status === 'done') text = 'Visit completed.';
  else if (me?.status === 'no_show') text = 'Marked as no-show.';
  else if (me?.status === 'cancelled') text = 'Booking cancelled.';
  else if (me && Date.parse(me.ends_at) <= Date.now()) text = 'This slot has passed.';
  else if (me?.status === 'serving') text = 'It is your turn now.';
  else if (me && Date.parse(me.starts_at) <= Date.now()) text = 'Your slot time has started. Please see the staff.';
  else if (me && !today) text = 'Your time schedule opens on the day of your visit.';
  else if (me) {
    const ahead = rows.filter((r) => r.id !== me.id && (r.status === 'serving' ||
      (r.status === 'booked' && r.starts_at < me.starts_at && Date.parse(r.ends_at) > Date.now())));
    const work = ahead.reduce((sum, r) => sum + Date.parse(r.ends_at) - Date.parse(r.starts_at), 0);
    const wait = Math.max(0, Math.ceil(Math.max(work, Date.parse(me.starts_at) - Date.now()) / 60000));
    text = `${serving ? `Now serving the ${clock(serving.starts_at)} slot` : 'No one is being served yet'}. Your slot is at ${clock(me.starts_at)}, about ${wait} min.`;
  }

  return (
    <>
      <p className="sb-card" role="status">{text}</p>
      {delay > 0 && (
        <p className="sb-card" role="status" style={{ color: '#b91c1c', background: '#fef2f2', border: '1px solid #fecaca' }}>
          <strong>Delayed by {delay} min.</strong>
          <span>Expected around {after(me!.starts_at, delay)}.</span>
        </p>
      )}
      {upcoming && <CancelButton bookingId={mine.id} businessId={mine.business_id} startsAt={mine.starts_at} />}
      <p role="alert">{error}</p>
    </>
  );
}

export default function MyBookings({ onBack }: { onBack: () => void }) {
  const [bookings, setBookings] = useState<Item[]>([]);
  const [open, setOpen] = useState<MyBooking | null>(null);
  const [message, setMessage] = useState('Loading...');
  useClock();

  useEffect(() => {
    if (open) return; // reload each time the list is shown
    async function load() {
      const local = getMyBookings().map((b) => ({
        ...b,
        status: b.status ?? 'booked',
        customerName: b.customerName ?? 'You',
      })) as Item[];

      function showLocal(text: string, empty: string) {
        setBookings(local);
        setMessage(local.length ? text : empty);
      }

      if (!navigator.onLine) {
        return showLocal('Offline: showing bookings saved on this device.', 'Offline and no saved bookings yet.');
      }
      const { data: auth } = await supabase.auth.getSession();
      if (!auth.session) return setMessage('Sign in to see your bookings.');

      const { data, error } = await supabase.from('bookings')
        .select('id, business_id, starts_at, ends_at, status, customer_name, delay_min, businesses(name), services(name)')
        .eq('user_id', auth.session.user.id)
        .order('starts_at', { ascending: false });
      if (error) {
        return showLocal('Could not reach the server. Showing saved bookings.', 'Could not load your bookings.');
      }

      const remote = (data as unknown as Saved[]).map((r) => ({
        id: r.id, business_id: r.business_id, starts_at: r.starts_at, endsAt: r.ends_at,
        status: r.status, customerName: r.customer_name,
        businessName: r.businesses.name, serviceName: r.services.name,
      })) as Item[];
      remote.forEach((r) => markBookingSynced(r.id, r.status));

      // keep only the phone's bookings that have not reached the server yet
      const waiting = local.filter((l) => l.queued && !remote.some((r) => r.id === l.id));
      const merged = [...remote, ...waiting];
      setBookings(merged);
      setMessage(merged.length ? '' : 'No bookings yet.');
    }
    void load();
  }, [open]);

  const newestFirst = [...bookings].sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at));
  const groups = [
    { title: 'Upcoming', items: newestFirst.filter((b) => !isPast(b)).reverse() },
    { title: 'Past', items: newestFirst.filter(isPast) },
  ];

  return (
    <main className="sb">
      <button type="button" className="sb-back" onClick={open ? () => setOpen(null) : onBack}>&larr; Back</button>
      <header className="sb-header">
        <h1>{open ? 'Time schedule' : 'Bookings'}</h1>
        {open && <p>{open.serviceName} at {open.businessName}, {when(open.starts_at)}</p>}
      </header>
           {open ? (
        <>
          <Queue mine={open} />
          <RescheduleButton bookingId={open.id} businessId={open.business_id} onMoved={() => setOpen(null)} />
        </>
      ) :  (
        <>
          <p role="status">{message}</p>
          {groups.map((g) => g.items.length > 0 && (
            <section key={g.title}>
              <h2>{g.title}</h2>
              <ul>
                {g.items.map((b) => (
                  <li key={b.id}>
                    <button type="button" className="sb-card" onClick={() => setOpen(b)}>
                      <strong>
                        {b.serviceName}
                        {b.status === 'cancelled' && ' (Cancelled)'}
                        {b.queued && b.status !== 'cancelled' && ' (Pending sync)'}
                      </strong>
                      <span>Booked for {b.customerName}</span>
                      <span>{b.businessName}, {when(b.starts_at)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </main>
  );
}