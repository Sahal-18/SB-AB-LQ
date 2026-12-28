import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useCarWash, day, at, clock } from '../lib/carWash'
import './queue.css'

const overlaps = (a: number, b: number, c: number, d: number) => a < d && b > c
const round = (t: number) => Math.ceil(t / 300000) * 300000

export default function CarWashBooking({ businessId, onBack }:
  { businessId: string; onBack?: () => void }) {
  const [date, setDate] = useState(day())
  const [serviceId, setServiceId] = useState('')
  const [start, setStart] = useState(0)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const { hours, washers, services, washes, error, load } = useCarWash(businessId, date)

  const back = onBack &&
    <button type="button" className="sb-back" onClick={onBack}>← Back</button>
  if (!hours) return <main className="sb-queue">{back}<p>{error || 'Loading…'}</p></main>

  const service = services.find(s => s.id === serviceId) ?? services[0]
  const length = (service?.duration_min ?? 0) * 60000
  const open = at(date, hours.open_time)
  const close = at(date, hours.close_time)
  const breakStart = at(date, '13:00:00')
  const breakEnd = at(date, '14:00:00')

  const taken = (id: string, t: number) => washes.some(w => w.staff_id === id &&
    overlaps(t, t + length, Date.parse(w.starts_at), Date.parse(w.ends_at)))
  const fits = (t: number) => t >= open && t + length <= close &&
    !overlaps(t, t + length, breakStart, breakEnd) && washers.some(w => !taken(w.id, t))

  // one line of back-to-back slots, so they never overlap
  const slots: { from: number; to: number; free: boolean }[] = []
  let t = open
  while (length && washers.length && t + length <= close) {
    if (fits(t)) {
      slots.push({ from: t, to: t + length, free: true })
      t += length
      continue
    }
    const next = [breakEnd, ...washes.map(w => Date.parse(w.ends_at))]
      .map(round).filter(c => c > t).sort((a, b) => a - b).find(fits)
    if (washers.some(w => taken(w.id, t)))
      slots.push({ from: t, to: Math.min(t + length, next ?? t + length), free: false })
    if (next === undefined) break
    t = next
  }
  const upcoming = slots.filter(s => s.from > Date.now())
  const chosen = upcoming.some(s => s.from === start && s.free)

  async function book(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const f = new FormData(form)
    const name = String(f.get('name')).trim()
   // const vehicle = String(f.get('vehicle')).trim()   
     setBusy(true)
    const { data, error } = await supabase.from('bookings').insert({
      business_id: businessId, service_id: service.id, customer_name: name,
      starts_at: new Date(start).toISOString(), ends_at: new Date(start + length).toISOString()
    }).select('token').single()
    if (error) setMessage(['23P01', '23505'].includes(error.code)
      ? 'That slot was just taken. Pick another.' : error.message)
    else {
      setMessage(`Booked for ${clock(start)}. Your token is ${data.token}.`)
      form.reset()
    }
    setStart(0)
    await load()
    setBusy(false)
  }

  return (
    <main className="sb-queue">
      {back}
      <h1>{hours.name}</h1>
      <form onSubmit={book}>
        <label>Service
          <select value={service?.id ?? ''}
            onChange={e => { setServiceId(e.target.value); setStart(0) }}>
            {services.map(s =>
              <option key={s.id} value={s.id}>{s.name}, {s.duration_min} min, ₹{s.price}</option>)}
          </select>
        </label>
        <label>Date
          <select value={date} onChange={e => { setDate(e.target.value); setStart(0) }}>
            {Array.from({ length: 7 }, (_, i) => <option key={i}>{day(i)}</option>)}
          </select>
        </label>
        <div className="sb-grid">
          {upcoming.map(s => (
            <button type="button" key={s.from} className="sb-plain" disabled={!s.free}
              aria-pressed={start === s.from} onClick={() => { setStart(s.from); setMessage('') }}>
              <strong>{clock(s.from)}</strong>
              <small>to {clock(s.to)}</small>
              <small>{!s.free ? 'Booked' : start === s.from ? 'Selected' : 'Available'}</small>
            </button>
          ))}
        </div>
        {!upcoming.length && <p>No slots left on this date.</p>}
        <label>Name and vehicle number<input name="name" pattern=".*\S.*" required /></label>
        <button disabled={!chosen || busy}>Confirm booking</button>
      </form>
      {(message || error) && <p role="alert">{message || error}</p>}
    </main>
  )
}