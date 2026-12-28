import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { day, clock } from '../lib/carWash'
import './queue.css'

type Alert = { id: string; starts_at: string; shop_message: string
  offered_start: string | null; offer_expires: string | null }

export default function WashAlerts() {
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const { data: auth } = await supabase.auth.getUser()
    if (!auth.user) return
    const { data } = await supabase.from('bookings')
      .select('id, starts_at, shop_message, offered_start, offer_expires')
      .eq('user_id', auth.user.id).eq('status', 'booked')
      .not('shop_message', 'is', null)
      .gte('starts_at', `${day()}T00:00:00+05:30`)
    setAlerts((data ?? []) as Alert[])
  }, [])

  useEffect(() => {
    void load()
    const channel = supabase.channel(`alerts-${Math.random()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => void load())
      .subscribe()
    const timer = setInterval(() => void load(), 15000)
    return () => { clearInterval(timer); void supabase.removeChannel(channel) }
  }, [load])

  async function accept(id: string) {
    const { error } = await supabase.rpc('accept_early', { p_booking: id })
    setError(error ? error.message : '')
    await load()
  }

  if (!alerts.length && !error) return null

  return (
    <section className="sb-queue" role="status">
      {alerts.map(a => (
        <div key={a.id}>
          <p><strong>{a.shop_message}</strong></p>
          <p>Your time: {clock(a.starts_at)}</p>
          {a.offered_start && Date.parse(a.offer_expires!) > Date.now() &&
            <button onClick={() => accept(a.id)}>Come at {clock(a.offered_start)}</button>}
        </div>
      ))}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}