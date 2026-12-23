import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import './queue.css'

type Status = 'pending' | 'approved' | 'rejected'
type Shop = { id: string; name: string; type: string; city: string; address: string; phone: string; status: Status }

const tabs: Status[] = ['pending', 'approved', 'rejected']

export default function Admin() {
  const [shops, setShops] = useState<Shop[]>([])
  const [tab, setTab] = useState<Status>('pending')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('businesses')
      .select('id, name, type, city, address, phone, status').order('name')
    setError(error?.message ?? '')
    if (data) setShops(data as Shop[])
    setLoading(false)
  }, [])
  useEffect(() => { void load() }, [load])

  async function decide(shop: Shop, status: Status) {
    if (status === 'rejected' && !window.confirm(`Reject ${shop.name}?`)) return
    setBusyId(shop.id)
    // select() reveals an update that was silently blocked by row level security
    const { data, error } = await supabase.from('businesses')
      .update({ status }).eq('id', shop.id).select('id')
    if (error || !data?.length) setError(error?.message ?? 'Not updated. Check your admin access.')
    else await load()
    setBusyId('')
  }

  const visible = shops.filter(s => s.status === tab)

  return (
    <main className="sb-queue">
      <h1>Shop approvals</h1>
      <div>
        {tabs.map(t => (
          <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t} ({shops.filter(s => s.status === t).length})
          </button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      {loading ? <p>Loading…</p> : !visible.length && <p>No {tab} shops.</p>}
      <ul>
        {visible.map(s => (
          <li key={s.id}>
            <span>{s.name}, {s.type}, {s.address}, {s.city}, {s.phone}</span>
            {s.status !== 'approved' && (
              <button disabled={!!busyId} onClick={() => decide(s, 'approved')}>Approve</button>
            )}
            {s.status !== 'rejected' && (
              <button disabled={!!busyId} onClick={() => decide(s, 'rejected')}>Reject</button>
            )}
          </li>
        ))}
      </ul>
      <button onClick={load}>Refresh</button>
      <button onClick={() => void supabase.auth.signOut()}>Sign out</button>
    </main>
  )
}