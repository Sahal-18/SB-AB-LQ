import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'

export type Washer = { id: string; name: string; service_ids: string[] }
export type Service = { id: string; name: string; duration_min: number; price: number }
export type Wash = {
  id: string
  token: number
  staff_id: string
  customer_name: string
  starts_at: string
  ends_at: string
  booked_start: string | null
  status: string
  called_at: string | null
  call_reply: 'coming' | 'later' | null
}

export const day = (i = 0) => new Date(Date.now() + i * 86400000)
  .toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
export const at = (date: string, time: string) => Date.parse(`${date}T${time}+05:30`)
export const clock = (t: number | string) => new Date(t)
  .toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' })

  
export function useCarWash(businessId: string, date: string) {
  const [hours, setHours] = useState<{ name: string; open_time: string; close_time: string }>()
  const [washers, setWashers] = useState<Washer[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [washes, setWashes] = useState<Wash[]>([])
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const [shop, staff, list, booked] = await Promise.all([
      supabase.from('businesses').select('name, open_time, close_time').eq('id', businessId).single(),
      supabase.from('staff').select('id, name, service_ids').eq('business_id', businessId).eq('active', true).order('name'),
      supabase.from('services').select('id, name, duration_min, price').eq('business_id', businessId),
      supabase.from('bookings').select('*').eq('business_id', businessId)
        .not('status', 'in', '(cancelled,no_show)')
        .gte('starts_at', `${date}T00:00:00+05:30`).lte('starts_at', `${date}T23:59:59+05:30`)
        .order('starts_at')
    ])
    const failed = shop.error || staff.error || list.error || booked.error
    setError(failed ? 'Could not load. Check the connection.' : '')
    if (failed) return
    setHours(shop.data!)
    setWashers(staff.data!)
    setServices(list.data!)
    setWashes(booked.data as Wash[])
  }, [businessId, date])

  useEffect(() => {
    void load()
    const channel = supabase.channel(`wash-${businessId}-${Math.random()}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'bookings', filter: `business_id=eq.${businessId}` },
        () => void load())
      .subscribe()
    const timer = setInterval(() => void load(), 30000)
    return () => { clearInterval(timer); void supabase.removeChannel(channel) }
  }, [businessId, load])

  return { hours, washers, services, washes, error, load }
}