import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Service = { id: string; name: string; duration_min: number }
type Taken = { starts_at: string; ends_at: string }

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
const clock = (t: number) => new Date(t)
  .toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' })

export default function ShopSlots({ businessId }: { businessId: string }) {
  const [date, setDate] = useState(today())
  const [hours, setHours] = useState<{ open_time: string; close_time: string }>()
  const [services, setServices] = useState<Service[]>([])
  const [serviceId, setServiceId] = useState('')
  const [taken, setTaken] = useState<Taken[]>([])

  useEffect(() => {
    void supabase.from('businesses').select('open_time, close_time')
      .eq('id', businessId).single().then(({ data }) => { if (data) setHours(data) })
    void supabase.from('services').select('id, name, duration_min')
      .eq('business_id', businessId).order('name').then(({ data }) => {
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
    void load()
    const channel = supabase.channel(`shop-slots-${businessId}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'bookings', filter: `business_id=eq.${businessId}` },
        () => void load())
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [businessId, load])

  const length = (services.find(s => s.id === serviceId)?.duration_min ?? 0) * 60000
  const slots: { time: number; state: 'available' | 'booked' | 'over' }[] = []
  if (hours && length) {
    const close = Date.parse(`${date}T${hours.close_time}+05:30`)
    for (let t = Date.parse(`${date}T${hours.open_time}+05:30`); t + length <= close; t += length) {
      const booked = taken.some(b =>
        t < Date.parse(b.ends_at) && t + length > Date.parse(b.starts_at))
      slots.push({ time: t, state: booked ? 'booked' : t < Date.now() ? 'over' : 'available' })
    }
  }
  const label = { available: 'Available', booked: 'Booked', over: 'Time over' }

  return (
    <section className="sb-queue">
      <h2>Slot book</h2>
      {!services.length && <p>No services yet. Add one in Services.</p>}
      <label>Service
        <select value={serviceId} onChange={e => setServiceId(e.target.value)}>
          {services.map(s => <option key={s.id} value={s.id}>{s.name} ({s.duration_min} min)</option>)}
        </select>
      </label>
      <label>Date<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      <p>{slots.filter(s => s.state === 'available').length} available,
        {' '}{slots.filter(s => s.state === 'booked').length} booked</p>
      <div className="sb-grid">
        {slots.map(s => (
          <span key={s.time} className={`sb-chip ${s.state}`}>
            <strong>{clock(s.time)}</strong>
            <small>{label[s.state]}</small>
          </span>
        ))}
      </div>
    </section>
  )
}