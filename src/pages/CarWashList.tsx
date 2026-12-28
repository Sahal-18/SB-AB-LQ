import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import './queue.css'

type Shop = { id: string; name: string; city: string }

export default function CarWashList() {
  const [shops, setShops] = useState<Shop[]>([])

  useEffect(() => {
    void supabase.from('businesses').select('id, name, city')
      .eq('type', 'carwash').eq('status', 'approved').order('name')
      .then(({ data }) => setShops(data ?? []))
  }, [])

  return (
    <section className="sb-queue">
      <h2>Book a car wash</h2>
      {!shops.length && <p>No car wash shops yet.</p>}
      <ul>
        {shops.map(s => (
          <li key={s.id}>
            <span>{s.name}, {s.city}</span>
            <a href={`/?wash=${s.id}`}>Book</a>
          </li>
        ))}
      </ul>
    </section>
  )
}