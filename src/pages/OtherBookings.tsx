import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Row = { id: string; customer_name: string; starts_at: string
  status: string; services: { name: string } | null }

export default function OtherBookings({ businessId }: { businessId: string }) {
  const [when, setWhen] = useState<'upcoming' | 'past'>('upcoming')
  const [rows, setRows] = useState<Row[]>([])

  useEffect(() => {
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
    const query = supabase.from('bookings')
      .select('id, customer_name, starts_at, status, services(name)')
      .eq('business_id', businessId)
    void (when === 'upcoming'
      ? query.gt('starts_at', `${today}T23:59:59+05:30`).order('starts_at')
      : query.lt('starts_at', `${today}T00:00:00+05:30`).order('starts_at', { ascending: false })
    ).limit(50).then(({ data }) => setRows((data ?? []) as unknown as Row[]))
  }, [businessId, when])

  return (
    <section className="sb-queue">
      <h2>Other bookings</h2>
      <label>Show
        <select value={when} onChange={e => setWhen(e.target.value as 'upcoming' | 'past')}>
          <option value="upcoming">Upcoming days</option>
          <option value="past">Past days</option>
        </select>
      </label>
      {!rows.length && <p>No bookings here.</p>}
      <ul>
        {rows.map(r => (
          <li key={r.id}>
            <span>
              {new Date(r.starts_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })},
              {' '}{r.services?.name}, {r.customer_name}, {r.status.replace('_', ' ')}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}