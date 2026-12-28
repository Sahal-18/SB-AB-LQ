import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

export default function ServiceForm({ businessId, onAdded }: { businessId: string; onAdded: (id: string) => void }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const values = new FormData(form)
    const name = String(values.get('name')).trim()
    const min = Number(values.get('min'))
    const max = Number(values.get('max'))
    if (!name) return setMessage('Enter a service name.')
    if (max < min) return setMessage('Maximum time cannot be less than minimum time.')

    setBusy(true)
    const { data, error } = await supabase.from('services').insert({
      business_id: businessId,
      name,
      min_min: min,
      max_min: max,
      duration_min: Math.round((min + max) / 2 / 5) * 5, 
      price: Number(values.get('price')),
    }).select('id').single()
    setBusy(false)

    if (error) return setMessage(error.message)
    form.reset()
    setMessage(`${name} added.`)
    onAdded(data.id)
  }

  return (
    <form onSubmit={add}>
      <h3>Add a service</h3>
      <label>Name<input name="name" required maxLength={60} /></label>
      <label>Minimum minutes<input name="min" type="number" min={5} max={480} required /></label>
      <label>Maximum minutes<input name="max" type="number" min={5} max={480} required /></label>
      <label>Price<input name="price" type="number" min={0} step="0.01" required /></label>
      <button disabled={busy}>{busy ? 'Adding…' : 'Add service'}</button>
      {message && <p role="status">{message}</p>}
    </form>
  )
}