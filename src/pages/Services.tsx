import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

type Service = { id: string; name: string; duration_min: number; price: number }

export default function Services({ businessId, example }: { businessId: string; example: string }) {
  const [list, setList] = useState<Service[]>([])
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('services')
      .select('id, name, duration_min, price').eq('business_id', businessId).order('name')
    if (error) return setError(error.message)
    setList(data)
  }, [businessId])
  useEffect(() => { void load() }, [load])

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const f = new FormData(form)
    const { error } = await supabase.from('services').insert({
      business_id: businessId, name: f.get('name'),
      duration_min: Number(f.get('duration')), price: Number(f.get('price'))
    })
    setError(error?.message ?? '')
    if (!error) form.reset()
    await load()
  }

  async function remove(id: string) {
    const { error } = await supabase.from('services').delete().eq('id', id)
    setError(error ? 'Could not remove it. It may already have bookings.' : '')
    await load()
  }

  return (
    <section className="sb-queue">
      <h2>Services</h2>
      <form onSubmit={add}>
        <label>Service<input name="name" placeholder={example} required /></label>
        <label>Minutes<input name="duration" type="number" min="5" required /></label>
        <label>Price (₹)<input name="price" type="number" min="0" required /></label>
        <button>Add service</button>
      </form>
      {error && <p role="alert">{error}</p>}
      <ul>
        {list.map(s => (
          <li key={s.id}>
            <span>{s.name}, {s.duration_min} min, ₹{s.price}</span>
            <button onClick={() => remove(s.id)} aria-label={`Remove ${s.name}`}>Remove</button>
          </li>
        ))}
      </ul>
    </section>
  )
}