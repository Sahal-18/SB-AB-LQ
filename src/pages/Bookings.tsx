import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Row = {
  id: string; customer_name: string; starts_at: string; ends_at: string
  status: string; services: { name: string; price: number } | null
}

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
const clock = (t: string) => new Date(t)
  .toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' })

export default function Bookings({ businessId, title }: { businessId: string; title: string }) {
  const [date, setDate] = useState(today())
  const [rows, setRows] = useState<Row[]>([])
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('bookings')
      .select('id, customer_name, starts_at, ends_at, status, services(name, price)')
      .eq('business_id', businessId)
      .gte('starts_at', `${date}T00:00:00+05:30`)
      .lte('starts_at', `${date}T23:59:59+05:30`)
      .order('starts_at')
    setError(error ? 'Could not load bookings.' : '')
    if (data) setRows(data as unknown as Row[])
  }, [businessId, date])

  useEffect(() => {
    void load()
    const channel = supabase.channel(`list-${businessId}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'bookings', filter: `business_id=eq.${businessId}` },
        () => void load())
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [businessId, load])

  async function cancel(id: string) {
    const { error } = await supabase.from('bookings').update({ status: 'cancelled' }).eq('id', id)
    if (error) setError('Could not cancel. Try again.')
    await load()
  }

  const active = rows.filter(r => r.status !== 'cancelled' && r.status !== 'no_show')
  const total = active.reduce((sum, r) => sum + Number(r.services?.price ?? 0), 0)

  return (
    <section className="sb-queue">
      <h2>{title}</h2>
      <label>Date<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      <p>{active.length} bookings, expected ₹{total}</p>
      {error && <p role="alert">{error}</p>}
      {!rows.length && <p>No bookings on this date.</p>}
      <ul>
        {rows.map(r => (
          <li key={r.id}>
            <strong>{clock(r.starts_at)} – {clock(r.ends_at)}</strong>
            <span>
              {r.customer_name}<br />
              {r.services?.name}, {r.status.replace('_', ' ')}
            </span>
            {r.status === 'booked' &&
              <button onClick={() => cancel(r.id)} aria-label={`Cancel ${r.customer_name}'s ${clock(r.starts_at)} slot`}>Cancel</button>}
          </li>
        ))}
      </ul>
    </section>
  )
}