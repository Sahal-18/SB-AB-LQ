import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { MyBooking } from '../lib/myBookings';

interface Row { id: string; token: number; status: string; starts_at: string; ends_at: string }

interface Saved {
  id: string; business_id: string; starts_at: string; token: number; status: string;
  businesses: { name: string }; services: { name: string };
}

type Item = MyBooking & { status: string };

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

function Queue({ mine }: { mine: MyBooking }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    async function load() {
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
      if (data) setRows(data);
    }
    const channel = supabase.channel(`queue-${mine.id}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'bookings', filter: `business_id=eq.${mine.business_id}` },
        load)
      .subscribe((status) => { if (status === 'SUBSCRIBED') load(); });
    load();
    return () => { live = false; supabase.removeChannel(channel); };
  }, [mine]);

  if (!rows) return <p role="status">{error || 'Loading…'}</p>;

  const me = rows.find((r) => r.id === mine.id);
  const serving = rows.find((r) => r.status === 'serving');
  const today = new Date(mine.starts_at).toDateString() === new Date().toDateString();

  let text = 'This booking no longer exists.';
  if (me?.status === 'serving') text = 'It is your turn now.';
  else if (me?.status === 'done') text = 'Visit completed.';
  else if (me?.status === 'no_show') text = 'Marked as no-show.';
  else if (me?.status === 'cancelled') text = 'Booking cancelled.';
  else if (me && !today) text = `Token ${me.token}. The queue opens on the day of your visit.`;
  else if (me) {
    const ahead = rows.filter((r) => r.id !== me.id && (r.status === 'serving' ||
      (r.status === 'booked' && r.starts_at < me.starts_at)));
    const work = ahead.reduce((sum, r) => sum + Date.parse(r.ends_at) - Date.parse(r.starts_at), 0);
    const wait = Math.max(0, Math.ceil(Math.max(work, Date.parse(me.starts_at) - Date.now()) / 60000));
    text = `${serving ? `Now serving token ${serving.token}` : 'No one is being served yet'}. You are token ${me.token}, about ${wait} min.`;
  }

  // allowed until 1 hour before the slot
  const canCancel = me?.status === 'booked' && Date.parse(me.starts_at) - Date.now() > 3600000;

  async function cancel() {
    if (!window.confirm('Cancel this booking?')) return;
    const { data, error } = await supabase.from('bookings')
      .update({ status: 'cancelled' })
      .eq('id', mine.id).eq('status', 'booked')
      .select('id');
    if (error) return setError(`Could not cancel: ${error.message}`);
    if (!data?.length) return setError('Could not cancel: no row was updated.');
    setRows((old) => old && old.map((r) => (r.id === mine.id ? { ...r, status: 'cancelled' } : r)));
    setError('');
  }

  return (
    <>
      <p className="sb-card" role="status">{text}</p>
      {canCancel && <button type="button" onClick={cancel}>Cancel booking</button>}
      <p role="alert">{error}</p>
    </>
  );
}

export default function MyBookings({ onBack }: { onBack: () => void }) {
  const [bookings, setBookings] = useState<Item[]>([]);
  const [open, setOpen] = useState<MyBooking | null>(null);
  const [message, setMessage] = useState('Loading…');

  useEffect(() => {
    if (open) return; // reload each time the list is shown
    async function load() {
      const { data: auth } = await supabase.auth.getSession();
      if (!auth.session) return setMessage('Sign in to see your bookings.');
      const { data, error } = await supabase.from('bookings')
        .select('id, business_id, starts_at, token, status, businesses(name), services(name)')
        .eq('user_id', auth.session.user.id)
        .order('starts_at', { ascending: false });
      if (error) return setMessage('Could not load your bookings.');
      const rows = data as unknown as Saved[];
      setBookings(rows.map((r) => ({
        id: r.id, business_id: r.business_id, starts_at: r.starts_at, token: r.token,
        status: r.status, businessName: r.businesses.name, serviceName: r.services.name,
      })));
      setMessage(rows.length ? '' : 'No bookings yet.');
    }
    void load();
  }, [open]);

  return (
    <main className="sb">
      <button type="button" className="sb-back" onClick={open ? () => setOpen(null) : onBack}>← Back</button>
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
                  <strong>{b.serviceName}{b.status === 'cancelled' && ' (Cancelled)'}</strong>
                  <span>{b.businessName}, {when(b.starts_at)}, token {b.token}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}