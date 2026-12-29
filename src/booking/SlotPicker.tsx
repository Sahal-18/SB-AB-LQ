import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { makeSlots, nextDays, type Range } from '../lib/slots';
import { saveBooking } from '../lib/saveBooking';
import { downloadIcs } from '../lib/ics';
import type { Business, Service } from '../lib/types';
import { enableReminders } from '../lib/push';
import ProgressBar from '../components/ProgressBar';
import { lunchBreak } from '../lib/breakTime';

interface Props { business: Business; service: Service; onBack: () => void }
type Slot = ReturnType<typeof makeSlots>[number];

const dayName = (d: Date) => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const timeName = (d: Date) => d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const validName = /^[\p{L}\p{M}][\p{L}\p{M} .'-]{1,59}$/u;
const STEPS = ['Choose a day', 'Pick a time', 'Enter your name', 'Confirmed'];

export default function SlotPicker({ business, service, onBack }: Props) {
  const [days] = useState(() => nextDays());
  const [day, setDay] = useState(days[0]);
  const [booked, setBooked] = useState<Range[] | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveProgress, setSaveProgress] = useState(0);
  const [done, setDone] = useState<{ id: string; slot: Slot; queued: boolean } | null>(null);
  const nameOk = validName.test(name.trim());

  useEffect(() => {
    let live = true;
    setBooked(null);
    setSlot(null);
    setNotice('');
    const end = new Date(day);
    end.setDate(end.getDate() + 1);
    if (!navigator.onLine) {
      setBooked([]);
      setNotice('You are offline. Showing the slot layout; the booking will be saved on this device and synced when you are back online.');
      return () => { live = false; };
    }
    supabase.from('bookings').select('starts_at, ends_at')
      .eq('business_id', business.id).neq('status', 'cancelled')
      .gte('starts_at', day.toISOString()).lt('starts_at', end.toISOString())
      .then(({ data, error }) => {
        if (!live) return;
        if (error) setNotice('Could not check booked slots. A slot shown as free may be taken.');
        setBooked(data ?? []);
      });
    return () => { live = false; };
  }, [business.id, day]);

  useEffect(() => {
    if (!saving) return;
    const timer = setInterval(() => setSaveProgress((p) => Math.min(90, p + 15)), 250);
    return () => clearInterval(timer);
  }, [saving]);

  async function book() {
    if (!slot || !nameOk) return;
    void enableReminders();
    setSaving(true);
    setSaveProgress(15);
    setMessage('');
    const id = crypto.randomUUID();
    try {
      const result = await saveBooking({
        id, business_id: business.id, service_id: service.id, customer_name: name.trim(),
        starts_at: slot.start.toISOString(), ends_at: slot.end.toISOString(),
      }, { businessName: business.name, serviceName: service.name });
      if (result.ok) setDone({ id, slot, queued: result.queued });
      else setMessage(result.message);
    } catch {
      setMessage('Could not save the booking. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  const step = done ? 4 : slot ? (nameOk ? 3 : 2) : 1;
  const progress = done ? 100 : saving ? saveProgress : step * 25;
  const progressLabel = done
    ? 'Booking confirmed'
    : saving
      ? 'Saving your booking…'
      : `Step ${step} of 4: ${STEPS[step - 1]}`;

  if (done) {
    return (
      <main className="sb">
        <header className="sb-header" role="status">
          <h1>{done.queued ? 'Booking saved on this device' : 'Booking saved'}</h1>
          <p>{done.queued
            ? 'You are offline. This booking is queued and will sync automatically when you are back online. Find it in My bookings.'
            : 'Your booking is confirmed. Find it any time in My bookings.'}</p>
        </header>
        <ProgressBar value={progress} label={progressLabel} className="sb-progress" />
        <p><strong>{service.name}</strong> at {business.name}<br />
          {dayName(done.slot.start)}, {timeName(done.slot.start)}</p>
        <div className="sb-grid">
          <button type="button" onClick={() => downloadIcs(done.id, `${service.name} at ${business.name}`,
            `${business.name}, ${business.city}`, done.slot.start, done.slot.end)}>Add to calendar</button>
          <button type="button" onClick={onBack}>Done</button>
        </div>
      </main>
    );
  }

  const lunch = lunchBreak(day.toLocaleDateString('en-CA'));
  const slots = booked
    ? makeSlots(day, business.open_time, business.close_time, service.duration_min, [...booked, lunch])
    : [];
  const isLunch = (s: Slot) =>
    s.start.getTime() < Date.parse(lunch.ends_at) && s.end.getTime() > Date.parse(lunch.starts_at);

  return (
    <main className="sb">
      <button type="button" className="sb-back" onClick={onBack}>← Back</button>
      <header className="sb-header">
        <h1>{service.name}</h1>
        <p>{business.name}</p>
      </header>
      <ProgressBar value={progress} label={progressLabel} className="sb-progress" />
      <div className="sb-grid" role="group" aria-label="Day">
        {days.map((d) => (
          <button key={d.getTime()} type="button" aria-pressed={d === day}
            onClick={() => { setDay(d); setMessage(''); }}>{dayName(d)}</button>
        ))}
      </div>
      <h2>Time</h2>
      <p role="status">{notice}</p>
      <div className="sb-grid" role="group" aria-label="Time">
        {slots.map((s) => (
          <button key={s.start.getTime()} type="button" disabled={s.taken}
            aria-pressed={slot?.start.getTime() === s.start.getTime()}
            onClick={() => setSlot(s)}>
            {timeName(s.start)}{isLunch(s) ? ' (lunch)' : s.taken ? ' (booked)' : ''}
          </button>
        ))}
      </div>
      {booked && !slots.length && <p>No slots left on this day.</p>}
      {slot && (
        <div className="sb-tools">
          <label>Your name
            <input value={name} maxLength={60} autoComplete="name" onChange={(e) => setName(e.target.value)} />
          </label>
          <button type="button" disabled={saving || !nameOk} onClick={book}>
            {saving ? 'Saving…' : 'Book'}
          </button>
        </div>
      )}
      {slot && name.trim() && !nameOk && <p role="alert">Enter a valid name, using letters only.</p>}
      <p role="alert">{message}</p>
    </main>
  );
}