import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { makeClinicSlots } from '../lib/clinicSlots'
import ProgressBar from '../components/ProgressBar'
import { lunchBreak } from '../lib/breakTime'




type Service = { id: string; name: string; duration_min: number; min_min: number | null; max_min: number | null }
type Taken = { starts_at: string; ends_at: string }
type Slot = { start: number; end: number; state: 'available' | 'booked' | 'over' | 'waiting' | 'break' }

const label = { available: 'Available', booked: 'Booked', over: 'Time over', waiting: 'Opens later', break: 'Lunch break' }
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
const clock = (t: number) => new Date(t)
  .toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' })

export default function ShopSlots({ businessId }: { businessId: string }) {
  const [date, setDate] = useState(today())
  const [services, setServices] = useState<Service[]>([])
  const [serviceId, setServiceId] = useState('')
  const [taken, setTaken] = useState<Taken[]>([])
  const [hours, setHours] = useState<{ open_time: string; close_time: string; type: string }>()
  const lunch = lunchBreak(date)
  const lunchStart = Date.parse(lunch.starts_at)
  const lunchEnd = Date.parse(lunch.ends_at)

  useEffect(() => {
    void supabase.from('businesses').select('open_time, close_time, type')
      .eq('id', businessId).single().then(({ data }) => { if (data) setHours(data) })
    void supabase.from('services').select('id, name, duration_min, min_min, max_min')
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
const loadServices = useCallback(async () => {
  const { data } = await supabase.from('services').select('id, name, duration_min, min_min, max_min')
    .eq('business_id', businessId).order('name')
  const list: Service[] = data ?? []
  setServices(list)
  return list
}, [businessId])

useEffect(() => {
  void supabase.from('businesses').select('open_time, close_time, type')
    .eq('id', businessId).single().then(({ data }) => { if (data) setHours(data) })
  void loadServices().then(list => setServiceId(list[0]?.id ?? ''))
}, [businessId, loadServices])
  useEffect(() => {
    void load()
    const channel = supabase.channel(`shop-slots-${businessId}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'bookings', filter: `business_id=eq.${businessId}` },
        () => void load())
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [businessId, load])

  const service = services.find(s => s.id === serviceId)
  const length = (service?.duration_min ?? 0) * 60000
  let slots: Slot[] = []
  if (hours && service && length) {
    const open = Date.parse(`${date}T${hours.open_time}+05:30`)
    const close = Date.parse(`${date}T${hours.close_time}+05:30`)
    if (hours.type === 'clinic') {
      slots = makeClinicSlots(open, close, service.duration_min, [...taken, lunch])
  .map(s => s.start === lunchStart ? { ...s, state: 'break' as const } : s)
    } else {
      for (let t = open; t + length <= close; t += length) {
        const booked = taken.some(b => t < Date.parse(b.ends_at) && t + length > Date.parse(b.starts_at))
        const onBreak = t < lunchEnd && t + length > lunchStart
      slots.push({ start: t, end: t + length, state: onBreak ? 'break' : booked ? 'booked' : t < Date.now() ? 'over' : 'available' })

      }
    }
    
  }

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
      <ProgressBar
        value={slots.length ? (slots.filter(s => s.state === 'booked').length / slots.length) * 100 : 0}
        label={`${slots.filter(s => s.state === 'available').length} available, ${slots.filter(s => s.state === 'booked').length} booked`}
        className="sb-queue-progress"
      />
      <div className="sb-grid">
        {slots.map(s => (
          <span key={s.start} className={`sb-chip ${s.state}`}>
            <strong>{clock(s.start)} to {clock(s.end)}</strong>
            <small>{label[s.state]}</small>
          </span>
        ))}
      </div>
    </section>
  )
}