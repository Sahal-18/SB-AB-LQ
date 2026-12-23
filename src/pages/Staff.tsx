import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useQueue, DEMO_BUSINESS } from '../lib/queue'
import './queue.css'

export default function Staff({ businessId = DEMO_BUSINESS }: { businessId?: string }) {
  const { rows, live, error, load } = useQueue(businessId)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState('')
  const serving = rows.find(r => r.status === 'serving')
  const waiting = rows.filter(r => r.status === 'booked')

  async function act(request: PromiseLike<{ error: unknown }>) {
    setBusy(true)
    setFailed('')
    const { error } = await request
    if (error) setFailed('That did not save. Check the connection and try again.')
    await load()
    setBusy(false)
  }

  return (
    <main className="sb-queue">
      <h1>Today's bookings</h1>
      <p>{live ? 'Updating live' : 'Not live'}</p>
      <button className="big" disabled={busy || (!serving && !waiting.length)}
        onClick={() => act(supabase.rpc('call_next', {
          p_business: businessId, p_expected: serving?.id ?? null
        }))}>
        {waiting.length ? 'Call next' : 'Finish current'}
      </button>
      {(failed || error) && <p role="alert">{failed || error}</p>}
      {!rows.length && <p>No bookings for today yet.</p>}
      <ul>
        {rows.map(r => (
          <li key={r.id}>
            <strong>{r.token}</strong>
            <span>{r.customer_name}, {r.status.replace('_', ' ')}</span>
            {(r.status === 'booked' || r.status === 'serving') &&
              <button disabled={busy} aria-label={`Mark token ${r.token} as no-show`}
                onClick={() => act(supabase.from('bookings')
                  .update({ status: 'no_show' }).eq('id', r.id))}>No-show</button>}
          </li>
        ))}
      </ul>
      {/* <button onClick={() => void supabase.auth.signOut()}>Sign out</button> */}
    </main>
  )
}