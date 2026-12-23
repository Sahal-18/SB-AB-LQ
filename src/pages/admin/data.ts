import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAutoRefresh } from '../../lib/useAutoRefresh'


export type Status = 'pending' | 'approved' | 'rejected' | 'blocked'
export type Category = 'all' | 'salon' | 'clinic' | 'carwash'
export type Shop = { id: string; name: string; type: string; city: string; address: string; phone: string; status: Status
  owner_id?: string; lat?: number | null; lng?: number | null; [key: string]: unknown }
export type User = { id: string; role: 'user' | 'shop' | 'admin'; full_name: string | null; phone?: string | null; blocked?: boolean }

export const categories: { id: Category; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'salon', label: 'Salon' },
  { id: 'clinic', label: 'Clinic' },
  { id: 'carwash', label: 'Car wash' },
]

export function useAdminData() {
  const [shops, setShops] = useState<Shop[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const [s, u] = await Promise.all([
      supabase.from('businesses').select('*').order('name'),
      supabase.from('profiles').select('*').order('full_name'),
    ])
    setError(s.error?.message ?? u.error?.message ?? '')
    if (s.data) setShops(s.data as Shop[])
    if (u.data) setUsers(u.data as User[])
    setLoading(false)
  }, [])
  useEffect(() => { void load() }, [load])
  useAutoRefresh(load)

  return { shops, users, loading, error, setError, load }
}
