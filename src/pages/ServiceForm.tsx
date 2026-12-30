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
    const price = Number(values.get('price'))
    if (!name) return setMessage('Enter a service name.')

    setBusy(true)
    const { data, error } = await supabase.from('services').insert({
      business_id: businessId,
      name,
      duration_min: Number(values.get('duration')),
      price,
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
      <label>Duration in minutes<input name="duration" type="number" min={5} max={480} required /></label>
      <label>Price<input name="price" type="number" min={0} required /></label>
      <button disabled={busy}>{busy ? 'Adding…' : 'Add service'}</button>
      {message && <p role="status">{message}</p>}
    </form>
  )
}