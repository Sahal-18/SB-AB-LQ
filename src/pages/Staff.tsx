import { useEffect, useState } from 'react'
import { liveQuery } from 'dexie'
import { supabase } from '../lib/supabase'
import { useQueue, DEMO_BUSINESS } from '../lib/queue'
import { queueDb, queueWrite, type Queued } from '../lib/queueWrite'
import './queue.css'

export default function Staff({ businessId = DEMO_BUSINESS }: { businessId?: string }) {
  const { rows, live, error, load } = useQueue(businessId)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState('')
  const [writes, setWrites] = useState<Queued[]>([])

  useEffect(() => {
    const sub = liveQuery(() => queueDb.writes.toArray()).subscribe({ next: setWrites })
    return () => sub.unsubscribe()
  }, [])

  // no-shows saved on this device but not yet synced
  const pending = writes.filter(w => !w.failed && w.values.status === 'no_show').map(w => w.rowId)
  const shown = rows.map(r => pending.includes(r.id) ? { ...r, status: 'no_show' as const } : r)
  const serving = shown.find(r => r.status === 'serving')
  const waiting = shown.filter(r => r.status === 'booked')

  // refresh from the server once something has synced
  useEffect(() => { void load() }, [pending.length])

  async function callNext() {
    setBusy(true)
    setFailed('')
    const { error } = await supabase.rpc('call_next', {
      p_business: businessId, p_expected: serving?.id ?? null
    })
    if (error) setFailed('That did not save. Check the connection and try again.')
    await load()
    setBusy(false)
  }

  async function noShow(id: string, status: string) {
    setFailed('')
    try {
      await queueWrite({
        table: 'bookings', action: 'update', rowId: id,
        values: { status: 'no_show' }, expect: { status },
        label: 'Mark no-show'
      })
    } catch {
      setFailed('Could not save on this device.')
    }
  }

  return (
    <main className="sb-queue">
      <h1>Today's bookings</h1>
      <p>{live ? 'Updating live' : 'Not live'}</p>
      <button className="big" disabled={busy || pending.length > 0 || (!serving && !waiting.length)}
        onClick={() => void callNext()}>
        {waiting.length ? 'Call next' : 'Finish current'}
      </button>
      {(failed || error) && <p role="alert">{failed || error}</p>}
      {!rows.length && <p>No bookings for today yet.</p>}
      <ul>
        {shown.map(r => (
          <li key={r.id}>
            <strong>{r.token}</strong>
            <span>{r.customer_name}, {r.status.replace('_', ' ')}{pending.includes(r.id) && ' (pending sync)'}</span>
            {(r.status === 'booked' || r.status === 'serving') &&
              <button disabled={busy} aria-label={`Mark token ${r.token} as no-show`}
                onClick={() => void noShow(r.id, r.status)}>No-show</button>}
          </li>
        ))}
      </ul>
    </main>
  )
}