import { useEffect, useState } from 'react'
import { useQueue, DEMO_BUSINESS, type Booking } from '../lib/queue'
import './queue.css'

const minutes = (r: Booking) => (Date.parse(r.ends_at) - Date.parse(r.starts_at)) / 60000
const clock = (t: string | number) => new Date(t)
  .toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' })
type Row = Booking & { delay_min?: number; updated_at?: string }
const after = (time: string, delay = 0) => Date.parse(time) + delay * 60000

export default function Queue({ businessId = DEMO_BUSINESS }: { businessId?: string }) {
  const params = new URLSearchParams(location.search)
  const { rows, live, error } = useQueue(params.get('b') ?? businessId) as { rows: Row[]; live: boolean; error: string }
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(t)
  }, [])

  const serving = rows.find(r => r.status === 'serving')
  const mine = rows.find(r => r.id === params.get('booking'))
  const ahead = mine ? rows.filter(r => r.status === 'booked' && r.starts_at < mine.starts_at) : []
  const left = !serving
  ? 0
  : serving.updated_at
    ? Math.max(0, minutes(serving) - (now - Date.parse(serving.updated_at)) / 60000)
    : minutes(serving)
  const wait = Math.ceil(ahead.reduce((sum, r) => sum + minutes(r), left))
  
  const delay = mine?.status === 'booked' ? (mine.delay_min ?? 0) : 0

  let message = 'Open this page from your booking to see your time slot.'
  if (mine?.status === 'booked') message = ahead.length
    ? `Your slot is at ${clock(mine.starts_at)}, about ${wait} min.`
    : `Your slot is at ${clock(mine.starts_at)}. You're next.`
  if (mine?.status === 'serving') message = `Your slot at ${clock(mine.starts_at)} is in progress.`
  if (mine?.status === 'done') message = 'Your visit is complete.'
  if (mine?.status === 'no_show') message = 'Marked as missed. Please speak to the staff.'
  if (mine?.status === 'cancelled') message = 'This booking was cancelled.'

  return (
    <main className="sb-queue">
      <h1>Today's time schedule</h1>
      <p className="slot-time">{serving ? `${clock(serving.starts_at)} - ${clock(serving.ends_at)}` : '-'}</p>
      <p className="mine" role="status">{message}</p>
      {delay > 0 && (
        <p role="status" style={{ color: '#c62828', fontWeight: 700, textAlign: 'center' }}>
          Delayed by {delay} min. Expected around {clock(after(mine!.starts_at, delay))}.
        </p>
      )}
      <p>{live ? 'Updating live' : 'Not live. This may be out of date.'}</p>
      {error && <p role="alert">{error}</p>}
      <ul>
        {rows.map(r => (
          <li key={r.id} className={r.id === mine?.id ? 'mine-row' : undefined}>
            <strong>{clock(r.starts_at)} - {clock(r.ends_at)}</strong>
            <span>
              {r.customer_name}, {r.status.replace('_', ' ')}
              {r.status === 'booked' && !!r.delay_min && (
                <><br /><strong style={{ color: '#c62828' }}>Delayed {r.delay_min} min, expected {clock(after(r.starts_at, r.delay_min))}</strong></>
              )}
            </span>
          </li>
        ))}
      </ul>
    </main>
  )
}
