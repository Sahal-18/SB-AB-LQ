import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import './queue.css'

type Shop = { id: string; name: string; type: string; city: string; address: string; phone: string }

export default function Admin() {
  const [shops, setShops] = useState<Shop[]>([])
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('businesses')
      .select('id, name, type, city, address, phone').eq('status', 'pending')
    setError(error?.message ?? '')
    setShops(data ?? [])
  }, [])
  useEffect(() => { void load() }, [load])

  async function decide(id: string, status: 'approved' | 'rejected') {
    const { error } = await supabase.from('businesses').update({ status }).eq('id', id)
    if (error) return setError(error.message)
    await load()
  }

  return (
    <main className="sb-queue">
      <h1>Shop approvals</h1>
      {error && <p role="alert">{error}</p>}
      {!shops.length && <p>No shops are waiting.</p>}
      <ul>
        {shops.map(s => (
          <li key={s.id}>
            <span>{s.name}, {s.type}, {s.address}, {s.city}, {s.phone}</span>
            <button onClick={() => decide(s.id, 'approved')}>Approve</button>
            <button onClick={() => decide(s.id, 'rejected')}>Reject</button>
          </li>
        ))}
      </ul>
      <button onClick={load}>Refresh</button>
      <button onClick={() => void supabase.auth.signOut()}>Sign out</button>
    </main>
  )
}