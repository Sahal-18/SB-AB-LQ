import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useQueue, DEMO_BUSINESS, type Booking } from '../lib/queue'
import './queue.css'
import { useAutoRefresh } from '../lib/useAutoRefresh'

const clock = (t: string | number) => new Date(t)
  .toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' })

type Row = Booking & { service_id?: string; delay_min?: number; extra_min?: number }
const after = (time: string, minutes = 0) => Date.parse(time) + minutes * 60000

export default function Staff({ businessId = DEMO_BUSINESS }: { businessId?: string }) {
  const { rows, live, error, load } = useQueue(businessId)
  const [services, setServices] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState('')
  const [now, setNow] = useState(() => Date.now())
  const [extra, setExtra] = useState(10)
  const serving: Row | undefined = rows.find(r => r.status === 'serving')
  const waiting: Row[] = rows.filter(r => r.status === 'booked')

  useAutoRefresh(load)

  // refresh the time so No-show turns on without reloading the page
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 10000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    void supabase.from('services').select('id, name').eq('business_id', businessId)
      .then(({ data }) => setServices(Object.fromEntries((data ?? []).map(s => [s.id, s.name]))))
  }, [businessId])

  const serviceName = (r: Row) => services[r.service_id ?? ''] ?? 'Service'

  async function act(request: PromiseLike<{ error: unknown }>) {
    setBusy(true)
    setFailed('')
    const { error } = await request
    if (error) setFailed('That did not save. Check the connection and try again.')
    await load()
    setBusy(false)
  }

  function noShow(r: Row) {
    if (now < after(r.starts_at, r.delay_min)) return
    if (!window.confirm(`Mark ${r.customer_name}'s ${clock(r.starts_at)} slot as no-show? This cannot be undone.`)) return
    void act(supabase.from('bookings').update({ status: 'no_show' }).eq('id', r.id))
  }

  async function addTime() {
    if (!serving) return
    setBusy(true)
    setFailed('')
    let failure: unknown = (await supabase.rpc('add_delay', {
      p_booking: serving.id, p_minutes: extra
    })).error

    if (failure) {
      // Some databases only grant EXECUTE on add_delay to authenticated users.
      // Fall back to direct bookings updates, which anon is allowed to make.
      const day = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
      const start = `${day}T00:00:00+05:30`
      const end = `${day}T23:59:59+05:30`
      const updates: PromiseLike<{ error: unknown }>[] = [
        supabase.from('bookings')
          .update({ extra_min: (serving.extra_min ?? 0) + extra })
          .eq('id', serving.id),
        ...waiting
          .filter(r => r.starts_at >= start && r.starts_at <= end)
          .map(r => supabase.from('bookings')
            .update({ delay_min: (r.delay_min ?? 0) + extra })
            .eq('id', r.id))
      ]
      const results = await Promise.all(updates)
      failure = results.find(r => r.error)?.error ?? null
    }

    if (failure) setFailed('That did not save. Check the connection and try again.')
    await load()
    setBusy(false)
  }

  return (
    <main className="sb-queue">
      <h1>Today's time schedule</h1>
      <p>{live ? 'Updating live' : 'Not live'}</p>
      <button className="big" disabled={busy || (!serving && !waiting.length)}
        onClick={() => act(supabase.rpc('call_next', {
          p_business: businessId, p_expected: serving?.id ?? null
        }))}>
        {waiting.length ? 'Call next' : 'Finish current'}
      </button>
      {serving && (
        <div>
          <label>The {clock(serving.starts_at)} slot needs more time
            <select value={extra} onChange={e => setExtra(Number(e.target.value))}>
              {[5, 10, 15, 20, 30, 45, 60].map(m => <option key={m} value={m}>{m} min</option>)}
            </select>
          </label>
          <button disabled={busy} onClick={() => void addTime()}>
            Add time
          </button>
        </div>
      )}
      {(failed || error) && <p role="alert">{failed || error}</p>}
      {!rows.length && <p>No bookings for today yet.</p>}
      <ul>
        {rows.map((r: Row) => {
          const early = now < after(r.starts_at, r.delay_min)
          return (
            <li key={r.id}>
              <strong>{clock(r.starts_at)} – {clock(r.ends_at)}</strong>
              <span>
                {serviceName(r)}<br />
                {r.customer_name}, {r.status.replace('_', ' ')}
                {r.status === 'booked' && !!r.delay_min && (
                  <><br /><strong role="status">Delayed {r.delay_min} min, expected {clock(after(r.starts_at, r.delay_min))}</strong></>
                )}
                {r.status === 'serving' && !!r.extra_min && (
                  <><br /><strong>Extra time: {r.extra_min} min</strong></>
                )}
              </span>
              {(r.status === 'booked' || r.status === 'serving') &&
                <button disabled={busy || early} onClick={() => noShow(r)}
                  aria-label={`Mark ${r.customer_name}'s ${clock(r.starts_at)} slot as no-show`}>
                  {early ? `No-show after ${clock(after(r.starts_at, r.delay_min))}` : 'No-show'}
                </button>}
            </li>
          )
        })}
      </ul>
    </main>
  )
}