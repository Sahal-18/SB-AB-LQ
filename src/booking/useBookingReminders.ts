import { useEffect } from 'react'
import { scheduleReminder } from '../lib/reminders'
import { getMyBookings } from '../lib/myBookings'

export function useBookingReminders(delays: Record<string, number> = {})  {
  
  useEffect(() => {
    let cancels: (() => void)[] = []
    const stop = () => cancels.forEach(cancel => cancel())
    const schedule = () => {
      stop()
      cancels = getMyBookings()
        .filter(b => !b.status || b.status === 'booked')
        .map(b => scheduleReminder(b.id, b.starts_at, delays[b.id]))
    }
    schedule()
    window.addEventListener('mybookings', schedule)
        return () => {
      stop()
      window.removeEventListener('mybookings', schedule)
    }
  }, [delays])
}
