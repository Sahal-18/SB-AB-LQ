import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Row = { id: string; token: number; customer_name: string; starts_at: string
  ends_at: string; status: string; services: { name: string } | null }

const time = (t: string) => new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })

export default function ShopBookings({ businessId }: { businessId: string }) {
  const [date, setDate] = useState(new Date().toLocaleDateString('en-CA'))
  const [rows, setRows] = useState<Row[]>([])

  useEffect(() => {
    void supabase.from('bookings')
      .select('id, token, customer_name, starts_at, ends_at, status, services(name)')
      .eq('business_id', businessId).neq('status', 'cancelled')
      .gte('starts_at', `${date}T00:00:00+05:30`)
      .lte('starts_at', `${date}T23:59:59+05:30`)
      .order('starts_at')
      .then(({ data }) => setRows((data ?? []) as unknown as Row[]))
  }, [businessId, date])

  return (
    <section className="sb-queue">
      <h2>Booked slots</h2>
      <label>Date<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      {!rows.length && <p>No bookings on this date.</p>}
      <ul>
        {rows.map(r => (
          <li key={r.id}>
            <strong>{r.token}</strong>
            <span>{time(r.starts_at)} to {time(r.ends_at)}, {r.services?.name}, {r.customer_name}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}