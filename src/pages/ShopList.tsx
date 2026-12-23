import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export default function ShopList() {
  const [shops, setShops] = useState<{ id: string; name: string; type: string; city: string }[]>([])
  useEffect(() => {
    void supabase.from('businesses').select('id, name, type, city').eq('status', 'approved')
      .then(({ data }) => setShops(data ?? []))
  }, [])
  return (
    <ul>
      {shops.map(s => (
        <li key={s.id}><a href={`/?book=${s.id}`}>{s.name}, {s.type}, {s.city}</a></li>
      ))}
    </ul>
  )
}