import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useQueue, DEMO_BUSINESS, type Booking } from '../lib/queue'
import './queue.css'
import { useAutoRefresh } from '../lib/useAutoRefresh'


const clock = (t: string) => new Date(t)
  .toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' })

export default function Staff({ businessId = DEMO_BUSINESS }: { businessId?: string }) {
  const { rows, live, error, load } = useQueue(businessId)
  const [services, setServices] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState('')
  const [now, setNow] = useState(Date.now())
  const serving = rows.find(r => r.status === 'serving')
  const waiting = rows.filter(r => r.status === 'booked')

  
  // refresh the time so No-show turns on without reloading the page
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 10000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    void supabase.from('services').select('id, name').eq('business_id', businessId)
      .then(({ data }) => setServices(Object.fromEntries((data ?? []).map(s => [s.id, s.name]))))
  }, [businessId])

  const serviceName = (r: Booking) =>
    services[(r as Booking & { service_id: string }).service_id] ?? 'Service'

  async function act(request: PromiseLike<{ error: unknown }>) {
    setBusy(true)
    setFailed('')
    const { error } = await request
    if (error) setFailed('That did not save. Check the connection and try again.')
    await load()
    setBusy(false)
  }
useAutoRefresh(load)

  function noShow(r: Booking) {
    if (Date.now() < Date.parse(r.starts_at)) return
    if (!window.confirm(`Mark token ${r.token}, ${r.customer_name}, as no-show? This cannot be undone.`)) return
    void act(supabase.from('bookings').update({ status: 'no_show' }).eq('id', r.id))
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
        {rows.map(r => {
          const early = now < Date.parse(r.starts_at)
          return (
            <li key={r.id}>
              <strong>{r.token}</strong>
              <span>
                <strong>{clock(r.starts_at)} to {clock(r.ends_at)}</strong><br />
                {serviceName(r)}<br />
                {r.customer_name}, {r.status.replace('_', ' ')}
              </span>
              {(r.status === 'booked' || r.status === 'serving') &&
                <button disabled={busy || early} onClick={() => noShow(r)}
                  aria-label={`Mark token ${r.token} as no-show`}>
                  {early ? `No-show after ${clock(r.starts_at)}` : 'No-show'}
                </button>}
            </li>
          )
        })}
      </ul>
    </main>
  )
}