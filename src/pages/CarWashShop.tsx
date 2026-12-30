import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useCarWash, day, at, clock, type Wash } from '../lib/carwash'
import './queue.css'

type Action = 'start' | 'finish' | 'no_show' | 'offer'
const ORDER: Record<string, number> = { serving: 0, booked: 1, done: 2 }

// mirrors open_call() in the database
function isOpen(w: Wash) {
  if (w.status !== 'booked' || !w.called_at || w.call_reply === 'later') return false
  const limit = w.call_reply === 'coming' ? 15 : 2
  return Date.now() - Date.parse(w.called_at) < limit * 60000
}

function statusOf(w: Wash) {
  if (w.status === 'serving') return 'In service'
  if (w.status === 'done') return 'Done'
  if (w.call_reply === 'later') return "Can't come yet"
  if (isOpen(w)) return w.call_reply === 'coming' ? 'Coming' : 'Called'
  return w.called_at ? 'No reply' : 'Waiting'
}

export default function CarWashShop({ businessId }: { businessId: string }) {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [extra, setExtra] = useState(10)
  const autoDelayed = useRef(new Set<string>())
  const { hours, washers, services, washes, error, load } = useCarWash(businessId, day())

  async function run(request: PromiseLike<{ error: { message: string } | null }>) {
    setBusy(true)
    const { error } = await request
    setMessage(error?.message ?? '')
    await load()
    setBusy(false)
  }
  const act = (id: string, action: Action) =>
    run(supabase.rpc('wash_action', { p_booking: id, p_action: action }))
  const call = (id: string) => run(supabase.rpc('call_customer', { p_booking: id }))
  const cancel = (id: string) => run(supabase.rpc('cancel_call', { p_booking: id }))
  const addTime = (id: string) =>
    run(supabase.rpc('add_time', { p_booking: id, p_minutes: extra }))

  // an overdue service adds 10 minutes by itself, once per end time
  useEffect(() => {
    const late = washes.find(w => w.status === 'serving' &&
      Date.parse(w.ends_at) < Date.now() && !autoDelayed.current.has(w.id + w.ends_at))
    if (!late) return
    autoDelayed.current.add(late.id + late.ends_at)
    void supabase.rpc('add_time', { p_booking: late.id, p_minutes: 10, p_auto: true })
      .then(({ error }) => {
        if (error) setMessage(error.message)
        return load()
      })
  }, [washes, load])

  const sorted = [...washes].sort((a, b) =>
    (ORDER[a.status] ?? 3) - (ORDER[b.status] ?? 3) ||
    Date.parse(a.starts_at) - Date.parse(b.starts_at))
  const serviceName = (id: string) => services.find(s => s.id === id)?.name ?? 'Service'
  const staffName = (id: string) => washers.find(w => w.id === id)?.name ?? ''
  const closing = hours ? at(day(), hours.close_time) : Infinity

  return (
    <section className="sb-queue">
      <h2>Today's bookings</h2>

      {washers.map(person => {
        const mine = washes.filter(w => w.staff_id === person.id)
        const serving = mine.find(w => w.status === 'serving')
        const open = mine.find(isOpen)
        const waiting = mine.filter(w => w.status === 'booked')
        const next = waiting.find(w => !w.called_at && w.call_reply !== 'later') ?? waiting[0]
        return (
          <button key={person.id} className="tb-next" disabled={busy || !!serving || !!open || !next}
            onClick={() => next && call(next.id)}>
            {person.name}:{' '}
            {serving ? `serving ${serving.customer_name}`
              : open ? (open.call_reply === 'coming' ? `${open.customer_name} is coming`
                : `waiting for ${open.customer_name} to reply`)
              : next ? `call ${next.customer_name} (token ${next.token})`
              : 'no one waiting'}
          </button>
        )
      })}

      <label>Extra time to add
        <select value={extra} onChange={e => setExtra(Number(e.target.value))}>
          {[5, 10, 15, 30].map(m => <option key={m} value={m}>{m} minutes</option>)}
        </select>
      </label>
      {(message || error) && <p role="alert">{message || error}</p>}
      {!washes.length && <p>No bookings for today yet.</p>}

      {sorted.map(w => {
        const serving = washes.some(x => x.staff_id === w.staff_id && x.status === 'serving')
        const otherCall = washes.some(x => x.staff_id === w.staff_id && x.id !== w.id && isOpen(x))
        return (
          <article key={w.id} className={`tb-card ${w.status}`}>
            <div className="tb-top">
              <span className="tb-token">{w.token}</span>
              <div className="tb-info">
                <strong>{clock(w.starts_at)} to {clock(w.ends_at)}</strong>
                <span>{w.customer_name}</span>
                <small>
                  {serviceName((w as Wash & { service_id: string }).service_id)}
                  {' · '}{staffName(w.staff_id)}
                  {Date.parse(w.ends_at) > closing && ' · past closing time'}
                </small>
              </div>
              <span className="tb-status">{statusOf(w)}</span>
            </div>

            {w.status === 'booked' && (
              <div className="tb-actions">
                <button disabled={busy || serving || otherCall}
                  onClick={() => act(w.id, 'start')}>Start</button>
                {isOpen(w)
                  ? <button disabled={busy} onClick={() => cancel(w.id)}>Cancel call</button>
                  : <button disabled={busy || serving || otherCall}
                      onClick={() => call(w.id)}>Call</button>}
                <button disabled={busy || serving || otherCall || isOpen(w)}
                  onClick={() => act(w.id, 'offer')}>Offer early</button>
                <button disabled={busy} onClick={() => addTime(w.id)}>Delay {extra} min</button>
                <button disabled={busy || Date.now() < Date.parse(w.starts_at)} onClick={() => {
                  if (window.confirm(`Mark ${w.customer_name} as no-show?`)) void act(w.id, 'no_show')
                }}>No-show</button>
              </div>
            )}

            {w.status === 'serving' && (
              <div className="tb-actions">
                <button disabled={busy} onClick={() => addTime(w.id)}>+{extra} min</button>
                <button disabled={busy} onClick={() => act(w.id, 'finish')}>Finish</button>
              </div>
            )}
          </article>
        )
      })}
    </section>
  )
}