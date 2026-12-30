import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { day, clock } from '../lib/carwash'
import './queue.css'

type Alert = { id: string; starts_at: string; updated_at: string; shop_message: string
  called_at: string | null; call_reply: string | null
  offered_start: string | null; offer_expires: string | null }

const keyOf = (a: Alert) => `${a.id}|${a.updated_at}`
const isCall = (a: Alert) => !!a.called_at && !a.call_reply
const isOffer = (a: Alert) => !!a.offered_start && Date.parse(a.offer_expires!) > Date.now()

function readSeen(): string[] {
  try { return JSON.parse(localStorage.getItem('seen-alerts') ?? '[]') } catch { return [] }
}

export default function WashAlerts() {
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [seen, setSeen] = useState(readSeen)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)

  const load = useCallback(async () => {
    const { data: auth } = await supabase.auth.getUser()
    if (!auth.user) return
    const { data } = await supabase.from('bookings')
      .select('id, starts_at, updated_at, shop_message, called_at, call_reply, offered_start, offer_expires')
      .eq('user_id', auth.user.id).eq('status', 'booked')
      .not('shop_message', 'is', null)
      .gte('starts_at', `${day()}T00:00:00+05:30`)
      .lte('starts_at', `${day()}T23:59:59+05:30`)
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

  // only calls, live offers and delay notices; replies and confirmations are not shown
  const current = alerts.find(a => !seen.includes(keyOf(a)) &&
    (isCall(a) || isOffer(a) || a.shop_message.includes('running')))

  useEffect(() => {
    if (current && !dialog.current?.open) dialog.current?.showModal()
  }, [current])

  if (!current) return null

  function dismiss(a: Alert) {
    const next = [...seen, keyOf(a)].slice(-50)
    setSeen(next)
    localStorage.setItem('seen-alerts', JSON.stringify(next))
    setError('')
  }

  async function answer(a: Alert, request: PromiseLike<{ error: { message: string } | null }>) {
    setBusy(true)
    const { error } = await request
    if (error) setError(error.message)
    else dismiss(a)
    await load()
    setBusy(false)
  }

  const call = isCall(current)
  const offer = !call && isOffer(current)

  return (
    <dialog ref={dialog} className="sb-pop" aria-labelledby="pop-title"
      onCancel={e => e.preventDefault()}>
      <h2 id="pop-title">{current.shop_message}</h2>
      <p>Your time: {clock(current.starts_at)}</p>
      {call && <>
        <button disabled={busy} onClick={() => answer(current,
          supabase.rpc('reply_call', { p_booking: current.id, p_coming: true }))}>
          I'm coming</button>
        <button disabled={busy} onClick={() => answer(current,
          supabase.rpc('reply_call', { p_booking: current.id, p_coming: false }))}>
          I can't come yet</button>
      </>}
      {offer && <button disabled={busy} onClick={() => answer(current,
        supabase.rpc('accept_early', { p_booking: current.id }))}>
        Come at {clock(current.offered_start!)}</button>}
      {(!call || error) &&
        <button onClick={() => dismiss(current)}>{offer ? 'No, thanks' : 'OK'}</button>}
      {error && <p role="alert">{error}</p>}
    </dialog>
  )
}