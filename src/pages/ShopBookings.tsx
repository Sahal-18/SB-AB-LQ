import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Service = { id: string; name: string; duration_min: number }
type Row = { id: string; customer_name: string; starts_at: string
  ends_at: string; status: string; services: { name: string } | null }
type Hours = { open_time: string; close_time: string }
type State = 'available' | 'booked' | 'over'

const clock = (t: number) => new Date(t)
  .toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' })

export default function ShopBookings({ businessId }: { businessId: string }) {
  const [date, setDate] = useState(new Date().toLocaleDateString('en-CA'))
  const [hours, setHours] = useState<Hours>()
  const [services, setServices] = useState<Service[]>()
  const [rows, setRows] = useState<Row[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    void supabase.from('businesses').select('open_time, close_time')
      .eq('id', businessId).single().then(({ data }) => { if (data) setHours(data) })
    void supabase.from('services').select('id, name, duration_min')
      .eq('business_id', businessId).order('name')
      .then(({ data }) => setServices(data ?? []))
  }, [businessId])

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('bookings')
      .select('id, customer_name, starts_at, ends_at, status, services(name)')
      .eq('business_id', businessId).neq('status', 'cancelled')
      .gte('starts_at', `${date}T00:00:00+05:30`)
      .lte('starts_at', `${date}T23:59:59+05:30`)
      .order('starts_at')
    setError(error ? 'Could not load bookings.' : '')
    setRows((data ?? []) as unknown as Row[])
  }, [businessId, date])

  useEffect(() => {
    void load()
    const channel = supabase.channel(`shop-slots-${businessId}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'bookings', filter: `business_id=eq.${businessId}` },
        () => void load())
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [businessId, load])

  function slotsFor(minutes: number) {
    const list: { time: number; state: State }[] = []
    if (!hours || !minutes) return list
    const length = minutes * 60000
    const close = Date.parse(`${date}T${hours.close_time}+05:30`)
    for (let t = Date.parse(`${date}T${hours.open_time}+05:30`); t + length <= close; t += length) {
      const booked = rows.some(r =>
        t < Date.parse(r.ends_at) && t + length > Date.parse(r.starts_at))
      list.push({ time: t, state: booked ? 'booked' : t < Date.now() ? 'over' : 'available' })
    }
    return list
  }

  return (
    <section className="sb-queue">
      <h2>Slot availability</h2>
      <label>Date<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      {error && <p role="alert">{error}</p>}
      {services?.length === 0 && <p>No services yet. Add one below to see slots.</p>}

      {services?.map(s => {
        const slots = slotsFor(s.duration_min)
        const count = (state: State) => slots.filter(x => x.state === state).length
        return (
          <div key={s.id}>
            <h3>{s.name} ({s.duration_min} min)</h3>
            <p>{count('available')} available, {count('booked')} booked</p>
            <div className="sb-grid">
              {slots.map(x => (
                <span key={x.time} className={`sb-chip ${x.state}`}>
                  <strong>{clock(x.time)}</strong>
                  <small>{x.state === 'over' ? 'Time over' : x.state === 'booked' ? 'Booked' : 'Available'}</small>
                </span>
              ))}
            </div>
          </div>
        )
      })}

      <h3>Who booked</h3>
      {!rows.length && <p>No bookings on this date.</p>}
      <ul>
        {rows.map(r => (
          <li key={r.id}>
            <strong>{clock(Date.parse(r.starts_at))} – {clock(Date.parse(r.ends_at))}</strong>
            <span>{r.services?.name}, {r.customer_name}, {r.status.replace('_', ' ')}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}