import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useCarWash, day, clock } from '../lib/carwash'
import './queue.css'

export default function SalonSlots({ businessId }: { businessId: string }) {
  const [date, setDate] = useState(day())
  const [message, setMessage] = useState('')
  const { washers: staff, services, washes, error, load } = useCarWash(businessId, date)

  async function run(request: PromiseLike<{ error: { message: string } | null }>) {
    const { error } = await request
    setMessage(error?.message ?? '')
    await load()
  }

  const toggle = (staffId: string, ids: string[], serviceId: string, on: boolean) =>
    run(supabase.from('staff').update({
      service_ids: on ? [...ids, serviceId] : ids.filter(i => i !== serviceId)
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
      <label>Date<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      {(message || error) && <p role="alert">{message || error}</p>}
      {!services.length && <p>No services yet. Add one in Services.</p>}

      {staff.map(person => {
        const booked = washes.filter(w => w.staff_id === person.id)
        return (
          <div key={person.id}>
            <h3>{person.name}</h3>
            <p>Services:</p>
            {services.map(s => (
              <label key={s.id} className="sb-check">
                <input type="checkbox" checked={person.service_ids.includes(s.id)}
                  onChange={e => void toggle(person.id, person.service_ids, s.id, e.target.checked)} />
                <span>{s.name} ({s.duration_min} min)</span>
              </label>
            ))}
            <p>Booked:</p>
            {!booked.length && <p>Free all day.</p>}
            <ul>
              {booked.map(w => (
                <li key={w.id}>
                  <span>{clock(w.starts_at)} to {clock(w.ends_at)}, {w.customer_name}</span>
                </li>
              ))}
            </ul>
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