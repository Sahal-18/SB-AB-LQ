import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useCarWash, day, clock } from '../lib/carwash'
import './queue.css'

type Action = 'start' | 'delay' | 'finish' | 'no_show' | 'offer'
const ORDER: Record<string, number> = { serving: 0, booked: 1, done: 2 }
const STATUS: Record<string, string> = { serving: 'In service', booked: 'Waiting', done: 'Done' }

export default function CarWashShop({ businessId }: { businessId: string }) {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const { washers, services, washes, error, load } = useCarWash(businessId, day())

  async function act(id: string, action: Action) {
    setBusy(true)
    const { error } = await supabase.rpc('wash_action', { p_booking: id, p_action: action })
    setMessage(error?.message ?? '')
    await load()
    setBusy(false)
  }

  // earliest waiting customer whose staff member is free
  const occupied = washes.filter(w => w.status === 'serving').map(w => w.staff_id)
  const next = washes.find(w => w.status === 'booked' && !occupied.includes(w.staff_id))

  const sorted = [...washes].sort((a, b) =>
    (ORDER[a.status] ?? 3) - (ORDER[b.status] ?? 3) ||
    Date.parse(a.starts_at) - Date.parse(b.starts_at))

  const serviceName = (id: string) => services.find(s => s.id === id)?.name ?? 'Service'
  const staffName = (id: string) => washers.find(w => w.id === id)?.name ?? ''

  return (
    <section className="sb-queue">
      <h2>Today's bookings</h2>

      <button className="tb-next" disabled={!next || busy}
        onClick={() => next && act(next.id, 'start')}>
        {next ? `Call next: token ${next.token}, ${next.customer_name} (${clock(next.starts_at)})`
          : washes.some(w => w.status === 'booked') ? 'Finish a current visit to call next'
          : 'No one is waiting'}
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
                {serviceName((w as typeof w & { service_id: string }).service_id)}
                {' · '}{staffName(w.staff_id)}
              </small>
            </div>
            <span className="tb-status">{STATUS[w.status] ?? w.status}</span>
          </div>

          {(w.status === 'booked' || w.status === 'serving') && (
            <div className="tb-actions">
              {w.status === 'booked' ? <>
                <button disabled={busy || occupied.includes(w.staff_id)}
                  onClick={() => act(w.id, 'start')}>Start</button>
                <button disabled={busy} onClick={() => act(w.id, 'offer')}>Offer early</button>
                <button disabled={busy} onClick={() => act(w.id, 'delay')}>+10 min</button>
                <button disabled={busy || Date.now() < Date.parse(w.starts_at)} onClick={() => {
                  if (window.confirm(`Mark ${w.customer_name} as no-show?`)) void act(w.id, 'no_show')
                }}>No-show</button>
              </> : <>
                <button disabled={busy} onClick={() => act(w.id, 'delay')}>+10 min</button>
                <button disabled={busy} onClick={() => act(w.id, 'finish')}>Finish</button>
              </>}
            </div>
          )}
        </article>
      ))}
    </section>
  )
}