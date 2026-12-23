import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { SHOP_TYPES, type ShopType } from '../lib/shopTypes'
import './queue.css'

type Shop = { name: string; type: ShopType; open_time: string; close_time: string }
type Service = { id: string; name: string; duration_min: number; price: number }
type Taken = { starts_at: string; ends_at: string }
type Done = { id: string; token: number; start: number; end: number }

const day = (i: number) => new Date(Date.now() + i * 86400000)
  .toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
const clock = (t: number) => new Date(t)
  .toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' })
const stamp = (t: number) => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, '')

export default function BookSlot({ businessId }: { businessId: string }) {
  const [shop, setShop] = useState<Shop>()
  const [services, setServices] = useState<Service[]>([])
  const [serviceId, setServiceId] = useState('')
  const [date, setDate] = useState(day(0))
  const [taken, setTaken] = useState<Taken[]>([])
  const [start, setStart] = useState(0)
  const [done, setDone] = useState<Done>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void supabase.from('businesses').select('name, type, open_time, close_time')
      .eq('id', businessId).single().then(({ data }) => { if (data) setShop(data as Shop) })
    void supabase.from('services').select('id, name, duration_min, price')
      .eq('business_id', businessId).then(({ data }) => {
        setServices(data ?? [])
        setServiceId(data?.[0]?.id ?? '')
      })
  }, [businessId])

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('bookings').select('starts_at, ends_at')
      .eq('business_id', businessId).neq('status', 'cancelled')
      .gte('starts_at', `${date}T00:00:00+05:30`)
      .lte('starts_at', `${date}T23:59:59+05:30`)
    if (error) return setError('Could not load slots. Check the connection.')
    setTaken(data)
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

  const service = services.find(s => s.id === serviceId)
  const length = (service?.duration_min ?? 0) * 60000
  const slots: { time: number; free: boolean }[] = []
  if (shop && length) {
    const close = Date.parse(`${date}T${shop.close_time}+05:30`)
    for (let t = Date.parse(`${date}T${shop.open_time}+05:30`); t + length <= close; t += length) {
      const free = t > Date.now() &&
        !taken.some(b => t < Date.parse(b.ends_at) && t + length > Date.parse(b.starts_at))
      slots.push({ time: t, free })
    }
  }

  async function book(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const name = String(new FormData(e.currentTarget).get('name'))
    setBusy(true)
    setError('')
    const { data, error } = await supabase.from('bookings').insert({
      business_id: businessId, service_id: serviceId, customer_name: name,
      starts_at: new Date(start).toISOString(), ends_at: new Date(start + length).toISOString()
    }).select('id, token').single()
    setBusy(false)
    if (error) setError(error.code === '23P01'
      ? 'Someone just booked that time. Pick another.'
      : 'Booking failed. Try again.')
    else setDone({ id: data.id, token: data.token, start, end: start + length })
    setStart(0)
    await load()
  }

  function calendar(b: Done) {
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SlotBook//EN', 'BEGIN:VEVENT',
      `UID:${b.id}`, `DTSTAMP:${stamp(Date.now())}`, `DTSTART:${stamp(b.start)}`,
      `DTEND:${stamp(b.end)}`, `SUMMARY:${shop?.name} appointment`,
      'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
    a.download = 'slotbook.ics'
    a.click()
    URL.revokeObjectURL(a.href)
  }

  if (!shop) return <p>Loading…</p>

  if (done) return (
    <section className="sb-queue">
      <h2>Booked at {shop.name}</h2>
      <p className="token">{done.token}</p>
      <p>{new Date(done.start).toLocaleDateString('en-IN')}, {clock(done.start)}</p>
      <button onClick={() => calendar(done)}>Add to calendar</button>
      <p><a href={`/?b=${businessId}&booking=${done.id}`}>Watch the live queue</a></p>
      <button onClick={() => setDone(undefined)}>Book another</button>
    </section>
  )

  return (
    <section className="sb-queue">
      <h2>Book at {shop.name}</h2>
      {!services.length && <p>No services yet.</p>}
      <form onSubmit={book}>
        <label>Service
          <select value={serviceId} onChange={e => { setServiceId(e.target.value); setStart(0) }}>
            {services.map(s => <option key={s.id} value={s.id}>{s.name}, ₹{s.price}</option>)}
          </select>
        </label>
        <label>Date
          <select value={date} onChange={e => setDate(e.target.value)}>
            {Array.from({ length: 7 }, (_, i) => <option key={i}>{day(i)}</option>)}
          </select>
        </label>
        <div className="sb-slots">
          {slots.map(s => (
            <button type="button" key={s.time} disabled={!s.free}
              aria-pressed={start === s.time} onClick={() => setStart(s.time)}>
              {clock(s.time)}
            </button>
          ))}
        </div>
        <label>{SHOP_TYPES[shop.type].customer}<input name="name" required /></label>
        <button disabled={!start || busy}>Confirm booking</button>
      </form>
      {error && <p role="alert">{error}</p>}
    </section>
  )
}