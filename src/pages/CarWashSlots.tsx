import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useCarWash, day, at, clock } from '../lib/carwash'
import './queue.css'

type State = 'available' | 'booked' | 'over' | 'break'
type Slot = { from: number; to: number; state: State }
const LABEL = { available: 'Available', booked: 'Booked', over: 'Time over', break: 'Break' }

export default function CarWashSlots({ businessId }: { businessId: string }) {
  const [date, setDate] = useState(day())
  const [serviceId, setServiceId] = useState('')
  const [message, setMessage] = useState('')
  const { hours, washers, services, washes, error, load } = useCarWash(businessId, date)

  if (!hours) return <p>{error || 'Loading…'}</p>

  const service = services.find(s => s.id === serviceId) ?? services[0]
  const length = (service?.duration_min ?? 0) * 60000

  function slotsFor(washerId: string) {
    const slots: Slot[] = []
    if (!length) return slots
    const busy: Slot[] = [
      { from: at(date, '13:00:00'), to: at(date, '14:00:00'), state: 'break' as State },
      ...washes.filter(w => w.staff_id === washerId).map(w =>
        ({ from: Date.parse(w.starts_at), to: Date.parse(w.ends_at), state: 'booked' as State }))
    ].sort((a, b) => a.from - b.from)

    let cursor = at(date, hours!.open_time)
    const fill = (until: number) => {
      for (; cursor + length <= until; cursor += length) {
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

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const name = String(new FormData(form).get('name')).trim()
    const { error } = await supabase.from('staff').insert({ business_id: businessId, name })
    setMessage(error?.message ?? '')
    if (!error) form.reset()
    await load()
  }

  async function remove(id: string) {
    const { count, error: check } = await supabase.from('bookings')
      .select('id', { count: 'exact', head: true })
      .eq('staff_id', id).in('status', ['booked', 'serving'])
      .gte('starts_at', `${day()}T00:00:00+05:30`)
    if (check) return setMessage(check.message)
    if (count) return setMessage('This washer still has upcoming bookings.')
    if (!window.confirm('Remove this washer?')) return
    const { error } = await supabase.from('staff').update({ active: false }).eq('id', id)
    setMessage(error?.message ?? '')
    await load()
  }

  return (
    <section className="sb-queue">
      <h2>Slot book</h2>
      <label>Service
        <select value={service?.id ?? ''} onChange={e => setServiceId(e.target.value)}>
          {services.map(s => <option key={s.id} value={s.id}>{s.name} ({s.duration_min} min)</option>)}
        </select>
      </label>
      <label>Date<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      {!services.length && <p>No services yet. Add one in Services.</p>}
      {(message || error) && <p role="alert">{message || error}</p>}

      {washers.map(washer => (
        <div key={washer.id}>
          <h3>{washer.name}{' '}
            {washers.length > 1 && <button onClick={() => remove(washer.id)}>Remove</button>}</h3>
          <div className="sb-grid">
            {slotsFor(washer.id).map(s => (
              <span key={`${s.from}-${s.state}`} className={`sb-chip ${s.state}`}
                aria-disabled={s.state === 'over'}>
                <strong>{clock(s.from)}</strong>
                <small>to {clock(s.to)}</small>
                <small>{LABEL[s.state]}</small>
              </span>
            ))}
          </div>
        </div>
      ))}

      <form onSubmit={add}>
        <label>New washer name<input name="name" pattern=".*\S.*" required /></label>
        <button>Add washer</button>
      </form>
    </section>
  )
}