import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useCarWash, day, clock, type Wash } from '../lib/carwash'
import './queue.css'

type Action = 'start' | 'finish' | 'no_show' | 'offer'
const ORDER: Record<string, number> = { serving: 0, booked: 1, done: 2 }

function statusOf(w: Wash) {
  if (w.status === 'serving') return 'In service'
  if (w.status === 'done') return 'Done'
  if (w.call_reply === 'coming') return 'Coming'
  if (w.call_reply === 'later') return "Can't come yet"
  return w.called_at ? 'Called' : 'Waiting'
}

export default function CarWashShop({ businessId }: { businessId: string }) {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const { washers, services, washes, error, load } = useCarWash(businessId, day())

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
  const delay = (id: string) => run(supabase.rpc('delay_visit', { p_booking: id }))

  // a visit running past its end time sends the delay by itself
  useEffect(() => {
    const late = washes.find(w => w.status === 'serving' && Date.parse(w.ends_at) < Date.now())
    if (!late) return
    void supabase.rpc('delay_visit', { p_booking: late.id, p_auto: true }).then(() => load())
  }, [washes, load])

  const occupied = washes.filter(w => w.status === 'serving').map(w => w.staff_id)
  const next = washes.find(w => w.status === 'booked' && !w.called_at &&
    !occupied.includes(w.staff_id))

  const sorted = [...washes].sort((a, b) =>
    (ORDER[a.status] ?? 3) - (ORDER[b.status] ?? 3) ||
    Date.parse(a.starts_at) - Date.parse(b.starts_at))

  const serviceName = (id: string) => services.find(s => s.id === id)?.name ?? 'Service'
  const staffName = (id: string) => washers.find(w => w.id === id)?.name ?? ''

  return (
    <section className="sb-queue">
      <h2>Today's bookings</h2>
      <button className="tb-next" disabled={!next || busy} onClick={() => next && call(next.id)}>
        {next ? `Call next: token ${next.token}, ${next.customer_name} (${clock(next.starts_at)})`
          : 'No one to call now'}
      </button>
      {(message || error) && <p role="alert">{message || error}</p>}
      {!washes.length && <p>No bookings for today yet.</p>}

      {sorted.map(w => (
        <article key={w.id} className={`tb-card ${w.status}`}>
          <div className="tb-top">
            <span className="tb-token">{w.token}</span>
            <div className="tb-info">
              <strong>{clock(w.starts_at)} to {clock(w.ends_at)}</strong>
              <span>{w.customer_name}</span>
              <small>
                {serviceName((w as Wash & { service_id: string }).service_id)}
                {' · '}{staffName(w.staff_id)}
              </small>
            </div>
            <span className="tb-status">{statusOf(w)}</span>
          </div>

          {w.status === 'booked' && (
            <div className="tb-actions">
              <button disabled={busy || occupied.includes(w.staff_id)}
                onClick={() => act(w.id, 'start')}>Start</button>
              <button disabled={busy} onClick={() => call(w.id)}>
                {w.called_at ? 'Call again' : 'Call'}</button>
              <button disabled={busy} onClick={() => act(w.id, 'offer')}>Offer early</button>
              <button disabled={busy} onClick={() => delay(w.id)}>+10 min</button>
              <button disabled={busy || Date.now() < Date.parse(w.starts_at)} onClick={() => {
                if (window.confirm(`Mark ${w.customer_name} as no-show?`)) void act(w.id, 'no_show')
              }}>No-show</button>
            </div>
          )}
          {w.status === 'serving' && (
            <div className="tb-actions">
              <button disabled={busy} onClick={() => delay(w.id)}>+10 min</button>
              <button disabled={busy} onClick={() => act(w.id, 'finish')}>Finish</button>
            </div>
          )}
        </article>
      ))}
    </section>
  )
}