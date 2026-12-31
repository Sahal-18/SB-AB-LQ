import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useCarWash, day, at, clock } from '../lib/carwash'
import './queue.css'

type State = 'available' | 'booked' | 'over' | 'break'
type Slot = { from: number; to: number; state: State; name?: string }
const LABEL = { available: 'Available', booked: 'Booked', over: 'Time over', break: 'Break' }

export default function SalonSlots({ businessId }: { businessId: string }) {
  const [date, setDate] = useState(day())
  const [serviceId, setServiceId] = useState('')
  const [message, setMessage] = useState('')
  const { hours, washers: staff, services, washes, error, load } = useCarWash(businessId, date)

  if (!hours) return <p>{error || 'Loading…'}</p>

  const service = services.find(s => s.id === serviceId) ?? services[0]
  const length = (service?.duration_min ?? 0) * 60000

  // bookings and break, with free slots filling the gaps
  function slotsFor(staffId: string, canDo: boolean) {
    const busy: Slot[] = [
      { from: at(date, '13:00:00'), to: at(date, '14:00:00'), state: 'break' as State },
      ...washes.filter(w => w.staff_id === staffId).map(w => ({
        from: Date.parse(w.starts_at), to: Date.parse(w.ends_at),
        state: 'booked' as State, name: w.customer_name
      }))
    ].sort((a, b) => a.from - b.from)

    const slots: Slot[] = []
    let cursor = at(date, hours!.open_time)
    const fill = (until: number) => {
      for (; canDo && length && cursor + length <= until; cursor += length) {
        slots.push({ from: cursor, to: cursor + length,
          state: cursor < Date.now() ? 'over' : 'available' })
      }
    }
    for (const item of busy) {
      fill(item.from)
      slots.push(item)
      cursor = Math.max(cursor, item.to)
    }
    fill(at(date, hours!.close_time))
    return slots
  }

  async function run(request: PromiseLike<{ error: { message: string } | null }>) {
    const { error } = await request
    setMessage(error?.message ?? '')
    await load()
  }

  const toggle = (staffId: string, ids: string[], id: string, on: boolean) =>
    run(supabase.from('staff').update({
      service_ids: on ? [...ids, id] : ids.filter(i => i !== id)
    }).eq('id', staffId))

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const name = String(new FormData(form).get('name')).trim()
    await run(supabase.from('staff').insert({ business_id: businessId, name }))
    form.reset()
  }

  return (
    <section className="sb-queue">
      <h2>Stylists and slots</h2>
      <label>Service
        <select value={service?.id ?? ''} onChange={e => setServiceId(e.target.value)}>
          {services.map(s => <option key={s.id} value={s.id}>{s.name} ({s.duration_min} min)</option>)}
        </select>
      </label>
      <label>Date<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      {!services.length && <p>No services yet. Add one in Services.</p>}
      {(message || error) && <p role="alert">{message || error}</p>}

      {staff.map(person => {
        const canDo = !!service && person.service_ids.includes(service.id)
        const slots = slotsFor(person.id, canDo)
        return (
          <div key={person.id}>
            <h3>{person.name}</h3>
            {service && !canDo && <p>Does not do {service.name}.</p>}
            {canDo && <p>{slots.filter(s => s.state === 'available').length} slots available</p>}
            <div className="sb-grid">
              {slots.map(s => (
                <span key={`${s.from}-${s.state}`} className={`sb-chip ${s.state}`}>
                  <strong>{clock(s.from)}</strong>
                  <small>to {clock(s.to)}</small>
                  <small>{LABEL[s.state]}</small>
                  {s.name && <small>{s.name}</small>}
                </span>
              ))}
            </div>
            <details>
              <summary>Services {person.name} does</summary>
              {services.map(s => (
                <label key={s.id} className="sb-check">
                  <input type="checkbox" checked={person.service_ids.includes(s.id)}
                    onChange={e => void toggle(person.id, person.service_ids, s.id, e.target.checked)} />
                  <span>{s.name} ({s.duration_min} min)</span>
                </label>
              ))}
            </details>
          </div>
        )
      })}

      <form onSubmit={add}>
        <label>New stylist name<input name="name" pattern=".*\S.*" required /></label>
        <button>Add stylist</button>
      </form>
    </section>
  )
}