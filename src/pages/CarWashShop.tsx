import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useCarWash, day, clock } from '../lib/carWash'
import './queue.css'

export default function CarWashShop({ businessId }: { businessId: string }) {
  const [message, setMessage] = useState('')
  const { washers, services, washes, error, load } = useCarWash(businessId, day())

 async function act(id: string, action: 'start' | 'delay' | 'finish' | 'no_show' | 'offer') {
    const { error } = await supabase.rpc('wash_action', { p_booking: id, p_action: action })
    setMessage(error?.message ?? '')
    await load()
  }

  const serviceName = (id: string) => services.find(s => s.id === id)?.name ?? 'Service'

  return (
    <section className="sb-queue">
      <h2>Today's bookings</h2>
      {(message || error) && <p role="alert">{message || error}</p>}
      {!washes.length && <p>No bookings for today yet.</p>}
      <ul>
        {washes.map(w => (
          <li key={w.id}>
            <strong>{w.token}</strong>
            <span>
              <strong>{clock(w.starts_at)} to {clock(w.ends_at)}</strong><br />
              {serviceName((w as typeof w & { service_id: string }).service_id)}<br />
              {w.customer_name}, {washers.find(x => x.id === w.staff_id)?.name}, {w.status}
            </span>
            {w.status === 'booked' && <>
              <button onClick={() => act(w.id, 'start')}>Start</button>
              <button onClick={() => act(w.id, 'offer')}>Offer early</button>
              <button onClick={() => act(w.id, 'delay')}>+10 min</button>
              <button disabled={Date.now() < Date.parse(w.starts_at)} onClick={() => {
                if (window.confirm('Mark as no-show?')) void act(w.id, 'no_show')
              }}>No-show</button>
            </>}
            {w.status === 'serving' && <>
              <button onClick={() => act(w.id, 'delay')}>+10 min</button>
              <button onClick={() => act(w.id, 'finish')}>Finish</button>
            </>}
          </li>
        ))}
      </ul>
    </section>
  )
}