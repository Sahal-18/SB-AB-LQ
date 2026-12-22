import { useEffect, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { useQueue, DEMO_BUSINESS, type Booking } from '../lib/queue'
import './queue.css'

function Login() {
  const [error, setError] = useState('')
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const { error } = await supabase.auth.signInWithPassword({
      email: String(f.get('email')), password: String(f.get('password'))
    })
    setError(error?.message ?? '')
  }
  return (
    <main className="sb-queue">
      <h1>Staff sign in</h1>
      <form onSubmit={submit}>
        <label>Email<input name="email" type="email" required /></label>
        <label>Password<input name="password" type="password" required /></label>
        <button>Sign in</button>
        {error && <p role="alert">{error}</p>}
      </form>
    </main>
  )
}

const nameOf = (r: Booking) =>
  (Array.isArray(r.booking_contacts) ? r.booking_contacts[0] : r.booking_contacts)?.name ?? 'Guest'

function Board({ businessId }: { businessId: string }) {
  const { rows, live, error, load } = useQueue(businessId, true)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState('')
  const serving = rows.find(r => r.status === 'serving')
  const waiting = rows.filter(r => r.status === 'waiting')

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
          <li key={r.id} className={r.status}>
            <strong>{r.token}</strong>
            <span>{nameOf(r)}, {r.status.replace('_', ' ')}</span>
            {(r.status === 'waiting' || r.status === 'serving') &&
              <button disabled={busy} aria-label={`Mark token ${r.token} as no-show`}
                onClick={() => act(supabase.from('bookings')
                  .update({ status: 'no_show' }).eq('id', r.id))}>No-show</button>}
          </li>
        ))}
      </ul>
      <button onClick={() => void supabase.auth.signOut()}>Sign out</button>
    </main>
  )
}

export default function Staff({ businessId = DEMO_BUSINESS }: { businessId?: string }) {
  const [session, setSession] = useState<Session | null>()
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  if (session === undefined) return <main>Loading…</main>
  return session ? <Board businessId={businessId} /> : <Login />
}