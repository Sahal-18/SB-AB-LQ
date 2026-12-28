import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { makeSlots, nextDays, type Range } from '../lib/slots';

interface Props { bookingId: string; businessId: string; onMoved: () => void }
interface Info { minutes: number; open: string; close: string; deadline: number }

const dayName = (d: Date) => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const timeName = (d: Date) => d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

export default function RescheduleButton({ bookingId, businessId, onMoved }: Props) {
  const [info, setInfo] = useState<Info | null>(null);
  const [why, setWhy] = useState('');
  const [days] = useState(() => nextDays());
  const [day, setDay] = useState<Date | null>(null);
  const [booked, setBooked] = useState<Range[] | null>(null);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void (async () => {
      const [booking, business] = await Promise.all([
        supabase.from('bookings').select('starts_at, ends_at, status').eq('id', bookingId).single(),
        supabase.from('businesses').select('open_time, close_time, cancel_cutoff_min').eq('id', businessId).single(),
      ]);
      const b = booking.data, shop = business.data;
      if (booking.error || business.error || !b || !shop) {
        return setWhy(`Reschedule not available: ${(booking.error ?? business.error)?.message ?? 'booking not found'}`);
      }
      if (b.status !== 'booked') return setWhy(`Reschedule not available: this booking is ${b.status}.`);
      setInfo({
        minutes: (Date.parse(b.ends_at) - Date.parse(b.starts_at)) / 60000,
        open: shop.open_time, close: shop.close_time,
        deadline: Date.parse(b.starts_at) - (shop.cancel_cutoff_min ?? 60) * 60000,
      });
    })();
  }, [bookingId, businessId]);

  async function pickDay(d: Date) {
    setDay(d);
    setBooked(null);
    setMessage('');
    const end = new Date(d);
    end.setDate(end.getDate() + 1);
    const { data, error } = await supabase.from('bookings').select('starts_at, ends_at')
      .eq('business_id', businessId).neq('status', 'cancelled').neq('id', bookingId)
      .gte('starts_at', d.toISOString()).lt('starts_at', end.toISOString());
    if (error) setMessage('Rescheduling needs an internet connection.');
    else setBooked(data);
  }

  async function move(start: Date, end: Date) {
    if (!window.confirm(`Move your booking to ${dayName(start)}, ${timeName(start)}?`)) return;
    setSaving(true);
    const { data, error } = await supabase.from('bookings')
      .update({ starts_at: start.toISOString(), ends_at: end.toISOString() })
      .eq('id', bookingId).eq('status', 'booked').select('id');
    setSaving(false);
    if (error?.code === '23P01') {
      await pickDay(day!);
      return setMessage('That slot was just taken. Pick another.');
    }
    if (error || !data.length) return setMessage(error?.message ?? 'Could not move this booking.');
    window.alert('Booking moved. Add the new time to your calendar again.');
    onMoved();
  }

  if (!info) return why ? <p>{why}</p> : null;
  if (Date.now() > info.deadline) {
    return <p>Rescheduling closed on {dayName(new Date(info.deadline))}, {timeName(new Date(info.deadline))}.</p>;
  }

  const slots = day && booked ? makeSlots(day, info.open, info.close, info.minutes, booked) : [];

  return (
    <section>
      <h2>Reschedule</h2>
      <div className="sb-grid" role="group" aria-label="New day">
        {days.map((d) => (
          <button key={d.getTime()} type="button" aria-pressed={d === day}
            onClick={() => void pickDay(d)}>{dayName(d)}</button>
        ))}
      </div>
      <div className="sb-grid" role="group" aria-label="New time">
        {slots.map((s) => (
          <button key={s.start.getTime()} type="button" disabled={s.taken || saving}
            onClick={() => void move(s.start, s.end)}>{timeName(s.start)}{s.taken && ' (booked)'}</button>
        ))}
      </div>
      {day && booked && !slots.length && <p>No slots left on this day.</p>}
      <p role="alert">{message}</p>
    </section>
  );
}
