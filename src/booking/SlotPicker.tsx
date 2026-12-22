import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { makeSlots, nextDays, type Range } from '../lib/slots';
import { saveBooking } from '../lib/saveBooking';
import { rememberBooking } from '../lib/myBookings';
import { downloadIcs } from '../lib/ics';
import type { Business, Service } from '../lib/types';

interface Props { business: Business; service: Service; onBack: () => void }
type Slot = ReturnType<typeof makeSlots>[number];

const dayName = (d: Date) => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const timeName = (d: Date) => d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

export default function SlotPicker({ business, service, onBack }: Props) {
  const [days] = useState(() => nextDays());
  const [day, setDay] = useState(days[0]);
  const [booked, setBooked] = useState<Range[] | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [reload, setReload] = useState(0);
  const [done, setDone] = useState<{ id: string; token: number; slot: Slot } | null>(null);

  useEffect(() => {
    let live = true;
    setBooked(null);
    setSlot(null);
    const end = new Date(day);
    end.setDate(end.getDate() + 1);
    supabase.from('bookings').select('starts_at, ends_at')
      .eq('business_id', business.id).neq('status', 'cancelled')
      .gte('starts_at', day.toISOString()).lt('starts_at', end.toISOString())
      .then(({ data, error }) => {
        if (!live) return;
        if (error) setMessage('Could not load slots. Check your connection.');
        else setBooked(data);
      });
    return () => { live = false; };
  }, [business.id, day, reload]);

  async function book() {
    if (!slot || !name.trim()) return;
    setSaving(true);
    setMessage('');
    const id = crypto.randomUUID();
    const result = await saveBooking({
      id, business_id: business.id, service_id: service.id, customer_name: name.trim(),
      starts_at: slot.start.toISOString(), ends_at: slot.end.toISOString(),
    });
    setSaving(false);
    if (result.token !== null) {
      rememberBooking({ id, business_id: business.id, businessName: business.name,
        serviceName: service.name, starts_at: slot.start.toISOString(), token: result.token });
      return setDone({ id, token: result.token, slot });
    }
    setMessage(result.message);
    if (result.taken) setReload((n) => n + 1);
  }

  if (done) {
    return (
      <main className="sb">
        <header className="sb-header" role="status">
          <h1>Booking confirmed</h1>
          <p>Your token number is {done.token}</p>
        </header>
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

  const slots = booked ? makeSlots(day, business.open_time, business.close_time, service.duration_min, booked) : [];

  return (
    <main className="sb">
      <button type="button" className="sb-back" onClick={onBack}>← Back</button>
      <header className="sb-header">
        <h1>{service.name}</h1>
        <p>{business.name}</p>
      </header>
      <div className="sb-grid" role="group" aria-label="Day">
        {days.map((d) => (
          <button key={d.getTime()} type="button" aria-pressed={d === day}
            onClick={() => { setDay(d); setMessage(''); }}>{dayName(d)}</button>
        ))}
      </div>
      <h2>Time</h2>
      <div className="sb-grid" role="group" aria-label="Time">
        {slots.map((s) => (
          <button key={s.start.getTime()} type="button" disabled={s.taken}
            aria-pressed={slot?.start.getTime() === s.start.getTime()}
            onClick={() => setSlot(s)}>{timeName(s.start)}{s.taken && ' (booked)'}</button>
        ))}
      </div>
      {booked && !slots.length && <p>No slots left on this day.</p>}
      {slot && (
        <div className="sb-tools">
          <label>Your name
            <input value={name} autoComplete="name" onChange={(e) => setName(e.target.value)} />
          </label>
          <button type="button" disabled={saving || !name.trim()} onClick={book}>
            {saving ? 'Booking…' : 'Book'}
          </button>
        </div>
      )}
      <p role="status">{message}</p>
    </main>
  );
}
