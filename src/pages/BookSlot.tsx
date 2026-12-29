import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import ProgressBar from '../components/ProgressBar'
import './queue.css'

type Service = { id: string; name: string; duration_min: number; price: number }
type Taken = { starts_at: string; ends_at: string }

const day = (i: number) => new Date(Date.now() + i * 86400000)
  .toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
const clock = (t: number) => new Date(t)
  .toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' })
const stamp = (t: number) => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, '')
const label = (d: string) => new Date(`${d}T12:00:00+05:30`)
  .toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })

export default function BookSlot({ businessId }: { businessId: string }) {
  const [hours, setHours] = useState<{ name: string; open_time: string; close_time: string }>()
  const [services, setServices] = useState<Service[]>([])
  const [serviceId, setServiceId] = useState('')
  const [date, setDate] = useState(day(0))
  const [taken, setTaken] = useState<Taken[]>([])
  const [start, setStart] = useState(0)
  const [message, setMessage] = useState('')
  const [link, setLink] = useState('')
  const [ics, setIcs] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    void supabase.from('businesses').select('name, open_time, close_time')
      .eq('id', businessId).single().then(({ data }) => { if (data) setHours(data) })
    void supabase.from('services').select('id, name, duration_min, price')
      .eq('business_id', businessId).then(({ data }) => {
        setServices(data ?? [])
        setServiceId(data?.[0]?.id ?? '')
      })
  }, [businessId])

  const load = useCallback(async () => {
    const { data } = await supabase.from('bookings').select('starts_at, ends_at')
      .eq('business_id', businessId).neq('status', 'cancelled')
      .gte('starts_at', `${date}T00:00:00+05:30`)
      .lte('starts_at', `${date}T23:59:59+05:30`)
    setTaken(data ?? [])
  }, [businessId, date])

  useEffect(() => {
    setStart(0)
    void load()
    const channel = supabase.channel(`slots-${businessId}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'bookings', filter: `business_id=eq.${businessId}` },
        () => void load())
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [businessId, load])

  const length = (services.find(s => s.id === serviceId)?.duration_min ?? 0) * 60000
  const slots: { time: number; booked: boolean }[] = []
  if (hours && length) {
    const close = Date.parse(`${date}T${hours.close_time}+05:30`)
    for (let t = Date.parse(`${date}T${hours.open_time}+05:30`); t + length <= close; t += length) {
      slots.push({ time: t, booked: taken.some(b =>
        t < Date.parse(b.ends_at) && t + length > Date.parse(b.starts_at)) })
    }
  }

  async function book(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    setBusy(true)
    setMessage('')
    setDone(false)
    const { data, error } = await supabase.from('bookings').insert({
      business_id: businessId, service_id: serviceId,
      customer_name: String(new FormData(form).get('name')),
      starts_at: new Date(start).toISOString(), ends_at: new Date(start + length).toISOString()
    }).select('id').single()
    if (error) {
      setMessage(error.code === '23P01' ? 'That time was just booked. Pick another.' : error.message)
    } else {
      setDone(true)
      setMessage(`Booked for ${label(date)}, ${clock(start)}.`)
      setLink(`/?b=${businessId}&booking=${data.id}`)
      setIcs(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SlotBook//EN', 'BEGIN:VEVENT',
        `UID:${data.id}`, `DTSTAMP:${stamp(Date.now())}`, `DTSTART:${stamp(start)}`,
        `DTEND:${stamp(start + length)}`, `SUMMARY:${hours?.name} appointment`,
        'END:VEVENT', 'END:VCALENDAR'].join('\r\n'))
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
    <section className="sb-queue">
      <h2>Slots at {hours?.name}</h2>
      <ProgressBar value={progress} label={stage} className="sb-queue-progress" />
      {!services.length && <p>No services yet. The shop needs to add one.</p>}
      <form onSubmit={book}>
        <label>Service
          <select value={serviceId} onChange={e => { setServiceId(e.target.value); setStart(0) }}>
            {services.map(s => <option key={s.id} value={s.id}>{s.name}, {s.duration_min} min, ₹{s.price}</option>)}
          </select>
        </label>
        <label>Date
          <select value={date} onChange={e => setDate(e.target.value)}>
            {Array.from({ length: 7 }, (_, i) => <option key={i}>{day(i)}</option>)}
          </select>
        </label>
        <div className="sb-slots">
          {slots.map(s => (
            <button type="button" key={s.time} disabled={s.booked || s.time < Date.now()}
              aria-pressed={start === s.time} onClick={() => setStart(s.time)}>
              {clock(s.time)}{s.booked && ' booked'}
            </button>
          ))}
        </div>
        <label>Customer name<input name="name" required /></label>
        <button disabled={!start || busy}>{busy ? 'Saving…' : 'Confirm booking'}</button>
      </form>
      {message && <p role="status">{message}</p>}
      {link && <p>
        <a href={link}>View booking status</a>{' | '}
        <a href={`data:text/calendar,${encodeURIComponent(ics)}`} download="slotbook.ics">Add to calendar</a>
      </p>}
    </section>
  )
}
