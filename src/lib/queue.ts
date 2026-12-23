import { useCallback, useEffect, useRef, useState } from 'react'
import Dexie, { type Table } from 'dexie'
import { supabase } from './supabase'

export const DEMO_BUSINESS = '11111111-1111-1111-1111-111111111111'

export interface Booking {
  id: string
  customer_name: string
  starts_at: string
  ends_at: string
  token: number
  status: 'booked' | 'serving' | 'done' | 'no_show' | 'cancelled'
  updated_at: string
}

type Cached = { id: string; day: string; rows: Booking[] }

// Separate name from queueWrite.ts (which also used slotbook-queue) to avoid Dexie schema conflicts
const cache = new Dexie('slotbook-queue-cache') as Dexie & { queues: Table<Cached, string> }
cache.version(1).stores({ queues: 'id' })

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })

export function useQueue(businessId: string) {
  const [rows, setRows] = useState<Booking[]>([])
  const [live, setLive] = useState(false)
  const [error, setError] = useState('')
  const fresh = useRef(false)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('bookings')
      .select('*')
      .eq('business_id', businessId)
      .gte('starts_at', `${today()}T00:00:00+05:30`)
      .lte('starts_at', `${today()}T23:59:59+05:30`)
      .order('token')
    if (error) return setError('Could not refresh. Showing the last saved queue.')
    const next = data as Booking[]
    fresh.current = true
    setError('')
    setRows(next)
    cache.queues.put({ id: businessId, day: today(), rows: next }).catch(() => {})
  }, [businessId])

  useEffect(() => {
    fresh.current = false
    cache.queues.get(businessId).then(c => {
      if (!fresh.current && c?.day === today()) setRows(c.rows)
    }).catch(() => {})
    void load()
    const channel = supabase.channel(`queue-${businessId}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'bookings', filter: `business_id=eq.${businessId}` },
        () => void load())
      .subscribe(status => {
        setLive(status === 'SUBSCRIBED')
        if (status === 'SUBSCRIBED') void load()
      })
    const off = () => setLive(false)
    window.addEventListener('online', load)
    window.addEventListener('offline', off)
    return () => {
      void supabase.removeChannel(channel)
      window.removeEventListener('online', load)
      window.removeEventListener('offline', off)
    }
  }, [businessId, load])

  return { rows, live, error, load }
}