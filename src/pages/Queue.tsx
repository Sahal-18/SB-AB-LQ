import { useEffect, useState } from 'react'
import { useQueue, DEMO_BUSINESS, type Booking } from '../lib/queue'
import './queue.css'

const minutes = (r: Booking) => (Date.parse(r.ends_at) - Date.parse(r.starts_at)) / 60000

export default function Queue({ businessId = DEMO_BUSINESS }: { businessId?: string }) {
  const params = new URLSearchParams(location.search)
  const { rows, live, error } = useQueue(params.get('b') ?? businessId)
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(t)
  }, [])

  const serving = rows.find(r => r.status === 'serving')
  const mine = rows.find(r => r.id === params.get('booking'))
  const ahead = mine ? rows.filter(r => r.status === 'booked' && r.token < mine.token) : []
  const left = serving
    ? Math.max(0, minutes(serving) - (now - Date.parse(serving.updated_at)) / 60000)
    : 0
  const wait = Math.ceil(ahead.reduce((sum, r) => sum + minutes(r), left))

  let message = 'Open this page from your booking to see your token.'
  if (mine?.status === 'booked') message = ahead.length
    ? `You are token ${mine.token}, about ${wait} min.`
    : `You are token ${mine.token}. You're next.`
  if (mine?.status === 'serving') message = `Token ${mine.token}: it's your turn.`
  
  if (mine?.status === 'done') message = 'Your visit is complete.'
  if (mine?.status === 'no_show') message = 'Marked as missed. Please speak to the staff.'
  if (mine?.status === 'cancelled') message = 'This booking was cancelled.'

  return (
    <main className="sb-queue">
      <h1>Now serving</h1>
      <p className="token">{serving?.token ?? '–'}</p>
      <p className="mine" role="status">{message}</p>
      <p>{live ? 'Updating live' : 'Not live. This may be out of date.'}</p>
      {error && <p role="alert">{error}</p>}
    </main>
  )
}