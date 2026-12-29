import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useCarWash, day, clock } from '../lib/carwash'
import './queue.css'

export default function SalonSlots({ businessId }: { businessId: string }) {
  const [date, setDate] = useState(day())
  const [skills, setSkills] = useState<string[]>([])
  const [message, setMessage] = useState('')
  const { washers: staff, services, washes, error, load } = useCarWash(businessId, date)

  const loadSkills = useCallback(async () => {
    const { data } = await supabase.from('staff_services').select('staff_id, service_id')
    setSkills((data ?? []).map(k => `${k.staff_id}:${k.service_id}`))
  }, [])
  useEffect(() => { void loadSkills() }, [loadSkills, staff.length, services.length])

  async function run(request: PromiseLike<{ error: { message: string } | null }>) {
    const { error } = await request
    setMessage(error?.message ?? '')
    await Promise.all([load(), loadSkills()])
  }
  const toggle = (staffId: string, serviceId: string, on: boolean) => run(on
    ? supabase.from('staff_services').insert({ staff_id: staffId, service_id: serviceId })
    : supabase.from('staff_services').delete().eq('staff_id', staffId).eq('service_id', serviceId))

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

      {staff.map(person => (
        <div key={person.id}>
          <h3>{person.name}</h3>
          <p>Services:</p>
          {services.map(s => (
            <label key={s.id}><span>
              <input type="checkbox" checked={skills.includes(`${person.id}:${s.id}`)}
                onChange={e => void toggle(person.id, s.id, e.target.checked)} /> {s.name}
            </span></label>
          ))}
          <p>Booked:</p>
          <ul>
            {washes.filter(w => w.staff_id === person.id).map(w => (
              <li key={w.id}>
                <span>{clock(w.starts_at)} to {clock(w.ends_at)}, {w.customer_name}</span>
              </li>
            ))}
          </ul>
          {!washes.some(w => w.staff_id === person.id) && <p>Free all day.</p>}
        </div>
      ))}

      <form onSubmit={add}>
        <label>New stylist name<input name="name" pattern=".*\S.*" required /></label>
        <button>Add stylist</button>
      </form>
    </section>
  )
}