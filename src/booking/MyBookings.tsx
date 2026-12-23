import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { getMyBookings, markBookingSynced, type MyBooking } from '../lib/myBookings';
import CancelButton from './CancelButton';
import ReminderButton from './ReminderButton';
interface Row { id: string; token: number; status: string; starts_at: string; ends_at: string }

interface Saved {
  id: string; business_id: string; starts_at: string; token: number; status: string; customer_name: string;
  businesses: { name: string }; services: { name: string };
}

type Item = MyBooking & { status: string; customerName: string };

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

function Queue({ mine }: { mine: MyBooking }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    async function load() {
      if (!navigator.onLine) {
        if (!live) return;
        setError('You are offline. Showing saved booking details; live queue will update when you reconnect.');
        return;
      }
      const start = new Date(mine.starts_at);
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      const { data, error } = await supabase.from('bookings')
        .select('id, token, status, starts_at, ends_at')
        .eq('business_id', mine.business_id)
        .gte('starts_at', start.toISOString()).lt('starts_at', end.toISOString())
        .order('starts_at');
      if (!live) return;
      setError(error ? 'Could not update. Check your connection.' : '');
      if (data) {
        setRows(data);
        const me = data.find((r) => r.id === mine.id);
        if (me) markBookingSynced(mine.id, me.token, me.status);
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

  if (!rows) {
    if (mine.queued || mine.token === 0) {
      return (
        <>
          <p className="sb-card" role="status">This booking is saved on this device and waiting to sync. It will get a token after it is sent to the server.</p>
          <p role="alert">{error}</p>
        </>
      );
    }
    return <p role="status">{error || 'Loading...'}</p>;
  }

  const me = rows.find((r) => r.id === mine.id);
  const serving = rows.find((r) => r.status === 'serving');
  const today = new Date(mine.starts_at).toDateString() === new Date().toDateString();

  let text = 'This booking is waiting to sync to the server.';
  if (me?.status === 'serving') text = 'It is your turn now.';
  else if (me?.status === 'done') text = 'Visit completed.';
  else if (me?.status === 'no_show') text = 'Marked as no-show.';
  else if (me?.status === 'cancelled') text = 'Booking cancelled.';
  else if (me && Date.parse(me.ends_at) <= Date.now()) text = 'This slot has passed.';
  else if (me && Date.parse(me.starts_at) <= Date.now()) text = `Token ${me.token}. Your slot time has started. Please see the staff.`;
  else if (me && !today) text = `Token ${me.token}. The queue opens on the day of your visit.`;
  else if (me) {
    const ahead = rows.filter((r) => r.id !== me.id && (r.status === 'serving' ||
      (r.status === 'booked' && r.starts_at < me.starts_at && Date.parse(r.ends_at) > Date.now())));
    const work = ahead.reduce((sum, r) => sum + Date.parse(r.ends_at) - Date.parse(r.starts_at), 0);
    const wait = Math.max(0, Math.ceil(Math.max(work, Date.parse(me.starts_at) - Date.now()) / 60000));
    text = `${serving ? `Now serving token ${serving.token}` : 'No one is being served yet'}. You are token ${me.token}, about ${wait} min.`;
  }

  return (
    <>
      <p className="sb-card" role="status">{text}</p>
      {me?.status === 'booked' && <CancelButton bookingId={mine.id} businessId={mine.business_id} startsAt={mine.starts_at} />}
      <ReminderButton />
      <p role="alert">{error}</p>
    </>
  );
}

export default function MyBookings({ onBack }: { onBack: () => void }) {
  const [bookings, setBookings] = useState<Item[]>([]);
  const [open, setOpen] = useState<MyBooking | null>(null);
  const [message, setMessage] = useState('Loadingâ€¦');

  useEffect(() => {
    if (open) return; // reload each time the list is shown
    async function load() {
      const local = getMyBookings().map((b) => ({
        ...b,
        status: b.status ?? 'booked',
        customerName: b.customerName ?? 'You',
      })) as Item[];

      if (!navigator.onLine) {
        setBookings(local);
        setMessage(local.length ? 'Offline: showing bookings saved on this device.' : 'Offline and no saved bookings on this device yet.');
        return;
      }

      const { data: auth } = await supabase.auth.getSession();
      if (!auth.session) {
        setBookings(local);
        setMessage(local.length ? 'Showing bookings saved on this device. Sign in to refresh from server.' : 'Sign in to see your bookings.');
        return;
      }

      const { data, error } = await supabase.from('bookings')
        .select('id, business_id, starts_at, token, status, customer_name, businesses(name), services(name)')
        .eq('user_id', auth.session.user.id)
        .order('starts_at', { ascending: false });

      if (error) {
        setBookings(local);
        setMessage(local.length ? 'Could not load from server. Showing bookings saved on this device.' : 'Could not load your bookings.');
        return;
      }

      const rows = data as unknown as Saved[];
      const remote = rows.map((r) => ({
        id: r.id, business_id: r.business_id, starts_at: r.starts_at, token: r.token,
        status: r.status, customerName: r.customer_name,
        businessName: r.businesses.name, serviceName: r.services.name,
      })) as Item[];
      remote.forEach((r) => markBookingSynced(r.id, r.token, r.status));

      const merged = [...remote];
      for (const l of local) if (!merged.some((r) => r.id === l.id)) merged.push(l);
      merged.sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at));
      setBookings(merged);
      setMessage(merged.length ? '' : 'No bookings yet.');
    }
    void load();
  }, [open]);

  return (
    <main className="sb">
      <button type="button" className="sb-back" onClick={open ? () => setOpen(null) : onBack}>â† Back</button>
      <header className="sb-header">
        <h1>{open ? 'Live queue' : 'My bookings'}</h1>
        {open && <p>{open.serviceName} at {open.businessName}, {when(open.starts_at)}</p>}
      </header>
      {open ? <Queue mine={open} /> : (
        <>
          <p role="status">{message}</p>
          <ul>
            {bookings.map((b) => (
              <li key={b.id}>
                <button type="button" className="sb-card" onClick={() => setOpen(b)}>
                  <strong>{b.serviceName}{b.status === 'cancelled' && ' (Cancelled)'}{(b.queued || b.token === 0) && b.status !== 'cancelled' && ' (Pending sync)'}</strong>
                  <span>Booked for {b.customerName}</span>
                  <span>{b.businessName}, {when(b.starts_at)}{b.token ? `, token ${b.token}` : ', token pending'}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
