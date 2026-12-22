import { useCallback, useEffect, useRef, useState } from 'react'
import Dexie, { type Table } from 'dexie'
import { supabase } from './supabase'

export const DEMO_BUSINESS = '11111111-1111-1111-1111-111111111111'

export interface Booking {
  id: string
  slot_at: string
  token: number
  minutes: number
  status: 'waiting' | 'serving' | 'done' | 'no_show'
  updated_at: string
  booking_contacts?: { name: string } | { name: string }[] | null
}

type Cached = { id: string; day: string; rows: Booking[] }

// separate database, so it never clashes with lib/db.ts
const cache = new Dexie('slotbook-queue') as Dexie & { queues: Table<Cached, string> }
cache.version(1).stores({ queues: 'id' })

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })

export function useQueue(businessId: string, withNames = false) {
  const key = `${businessId}:${withNames}`
  const [rows, setRows] = useState<Booking[]>([])
  const [live, setLive] = useState(false)
  const [error, setError] = useState('')
  const fresh = useRef(false)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('bookings')
      .select(withNames ? '*, booking_contacts(name)' : '*')
      .eq('business_id', businessId).eq('day', today()).order('token')
    if (error) return setError('Could not refresh. Showing the last saved queue.')
    const next = data as unknown as Booking[]
    fresh.current = true
    setError('')
    setRows(next)
    cache.queues.put({ id: key, day: today(), rows: next }).catch(() => {})
  }, [businessId, withNames, key])

  useEffect(() => {
    cache.queues.get(key).then(c => {
      if (!fresh.current && c?.day === today()) setRows(c.rows)
    }).catch(() => {})
    void load()
    const channel = supabase.channel(`queue-${key}`)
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
  }, [businessId, key, load])

  return { rows, live, error, load }
}