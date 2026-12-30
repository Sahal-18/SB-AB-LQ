import { useEffect, useId, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { notify } from '../lib/reminders'
import { getMyBookings } from './myBookings'

type Row = { id: string; starts_at: string; delay_min: number; status: string }

// Returns { bookingId: minutes late } and notifies the next person in line
export function useDelayNotice() {
  const channelId = useId()
  const [delays, setDelays] = useState<Record<string, number>>({})
  const seen = useRef<Record<string, number>>({})

  useEffect(() => {
    const apply = (row: Row) => {
      if (!getMyBookings().some(b => b.id === row.id)) return
      const late = row.status === 'booked' ? (row.delay_min ?? 0) : 0
      setDelays(d => ({ ...d, [row.id]: late }))
      const previous = seen.current[row.id]
      seen.current[row.id] = late
      const key = `delay-${row.id}-${late}`
      if (previous === undefined || late <= previous || localStorage.getItem(key)) return
      localStorage.setItem(key, '1')
      const expected = new Date(Date.parse(row.starts_at) + late * 60000)
        .toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' })
      void notify('Running late', `You're next, about ${late} min behind. Expected at ${expected}.`, key)
    }

    async function check() {
      const ids = getMyBookings().map(b => b.id)
      if (!ids.length) return
      const { data } = await supabase.from('bookings')
        .select('id, starts_at, delay_min, status').in('id', ids)
      data?.forEach(apply)
    }

    void check()
    const channel = supabase.channel(`delays-${channelId}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'bookings' },
        payload => apply(payload.new as Row))
      .subscribe()
    window.addEventListener('mybookings', check)
    window.addEventListener('online', check)
    return () => {
      void supabase.removeChannel(channel)
      window.removeEventListener('mybookings', check)
      window.removeEventListener('online', check)
    }
  }, [channelId])

  return delays
}