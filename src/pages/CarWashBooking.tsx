import { useState, useEffect, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useCarWash, day, at, clock } from '../lib/carwash'
import ProgressBar from '../components/ProgressBar'
import './queue.css'

const overlaps = (a: number, b: number, c: number, d: number) => a < d && b > c
const round = (t: number) => Math.ceil(t / 300000) * 300000
const label = (d: string) => new Date(`${d}T12:00:00+05:30`)
  .toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })

type Props = { businessId: string; serviceId: string; onBack: () => void; salon?: boolean }

export default function CarWashBooking({ businessId, serviceId, onBack, salon }: Props) {
  const [date, setDate] = useState(day())
  const [start, setStart] = useState(0)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [skilled, setSkilled] = useState<string[]>([])
  const { hours, washers, services, washes, error, load } = useCarWash(businessId, date)

  useEffect(() => {
    void supabase.from('staff_services').select('staff_id').eq('service_id', serviceId)
      .then(({ data }) => setSkilled((data ?? []).map(k => k.staff_id)))
  }, [serviceId])

  // salon: only staff who do this service
  const team = salon ? washers.filter(w => skilled.includes(w.id)) : washers

  const back = <button type="button" className="cw-back" onClick={onBack}>← Back</button>
  const service = services.find(s => s.id === serviceId)
  if (!hours || !service) return <main className="cw">{back}<p>{error || 'Loading…'}</p></main>

  const length = service.duration_min * 60000
  const open = at(date, hours.open_time)
  const close = at(date, hours.close_time)
  const breakStart = at(date, '13:00:00')
  const breakEnd = at(date, '14:00:00')

  const taken = (id: string, t: number) => washes.some(w => w.staff_id === id &&
    overlaps(t, t + length, Date.parse(w.starts_at), Date.parse(w.ends_at)))
  const fits = (t: number) => t + length <= close &&
    !overlaps(t, t + length, breakStart, breakEnd) && team.some(w => !taken(w.id, t))

  // times when someone finishes
  const ends = washes.map(w => round(Date.parse(w.ends_at))).sort((a, b) => a - b)

  const slots: { from: number; free: boolean }[] = []
  let t = open
  while (team.length && t + length <= close) {
    if (overlaps(t, t + length, breakStart, breakEnd)) {
      t = breakEnd
      continue
    }
    const free = fits(t)
    slots.push({ from: t, free })
    const sooner = free ? undefined : ends.find(e => e > t && e < t + length && fits(e))
    t = sooner ?? t + length
  }
  const upcoming = slots.filter(s => s.from > Date.now())
  const chosen = upcoming.some(s => s.from === start && s.free)

  async function book(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    setBusy(true)
    setMessage('')
    setDone(false)
    const { error } = await supabase.from('bookings').insert({
      business_id: businessId, service_id: serviceId,
      customer_name: String(new FormData(form).get('name')).trim(),
      starts_at: new Date(start).toISOString(), ends_at: new Date(start + length).toISOString()
    })
    if (error) {
      setMessage(['23P01', '23505'].includes(error.code)
        ? 'That time was just taken. Pick another.' : error.message)
    } else {
      setDone(true)
      setMessage(`Booked for ${label(date)}, ${clock(start)}.`)
      form.reset()
    }
    setStart(0)
    setBusy(false)
    await load()
  }

  const progress = done ? 100 : busy ? 90 : start ? 65 : 30
  const stage = done
    ? 'Booking confirmed'
    : busy
      ? 'Saving your booking…'
      : start
        ? 'Time selected, enter your name'
        : 'Choose a time slot'

  return (
    <main className="cw">
      {back}
      <header className="cw-hero">
        <h1>{service.name}</h1>
        <p>{hours.name}</p>
      </header>
      <ProgressBar value={progress} label={stage} className="cw-progress" />

      <div className="cw-row">
        {Array.from({ length: 7 }, (_, i) => day(i)).map(d => (
          <button type="button" key={d} aria-pressed={date === d}
            onClick={() => { setDate(d); setStart(0); setMessage(''); setDone(false) }}>
            {label(d)}
          </button>
        ))}
      </div>

      <h2>Time</h2>
      <div className="cw-row">
        {upcoming.map(s => (
          <button type="button" key={s.from} disabled={!s.free} aria-pressed={start === s.from}
            onClick={() => { setStart(s.from); setMessage(''); setDone(false) }}>
            {clock(s.from)}{!s.free && <><br />(booked)</>}
          </button>
        ))}
      </div>
      {!upcoming.length && <p>No times left on this date.</p>}

      {chosen && (
        <form onSubmit={book}>
          <label>Name<input name="name" pattern=".*\S.*" required /></label>
          <button className="cw-confirm" disabled={busy}>Confirm {clock(start)}</button>
        </form>
      )}
      {(message || error) && <p role="alert">{message || error}</p>}
    </main>
  )
}