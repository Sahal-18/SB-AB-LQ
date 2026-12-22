import { useQueue, DEMO_BUSINESS } from '../lib/queue'
import './queue.css'

export default function Queue({ businessId = DEMO_BUSINESS }: { businessId?: string }) {
  const { rows, live, error } = useQueue(businessId)
  const bookingId = new URLSearchParams(location.search).get('booking')
  const serving = rows.find(r => r.status === 'serving')
  const mine = rows.find(r => r.id === bookingId)
  const ahead = mine ? rows.filter(r => r.status === 'waiting' && r.token < mine.token) : []
  const left = serving
    ? Math.max(0, serving.minutes - (Date.now() - Date.parse(serving.updated_at)) / 60000)
    : 0
  const wait = Math.ceil(ahead.reduce((sum, r) => sum + r.minutes, left))

  let message = 'Open this page from your booking to see your token.'
  if (mine?.status === 'waiting') message = ahead.length
    ? `You are token ${mine.token}, about ${wait} min.`
    : `You are token ${mine.token}. You're next.`
  if (mine?.status === 'serving') message = `Token ${mine.token}: it's your turn.`
  if (mine?.status === 'done') message = 'Your visit is complete.'
  if (mine?.status === 'no_show') message = 'Marked as missed. Please speak to the staff.'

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