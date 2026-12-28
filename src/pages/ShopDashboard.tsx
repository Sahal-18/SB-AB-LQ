import { useEffect, useState, type CSSProperties, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { signOut } from '../lib/signOut'
import Staff from './Staff'
import ShopSlots from './ShopSlots'
import OtherBookings from './OtherBookings'
import ShopProfile from './ShopProfile'
import './queue.css'
import { useCategories } from '../lib/categories'

type Shop = { name: string; type: string }
type Service = { id: string; name: string; duration_min: number; price: number }
const TABS = ['Services', 'Slot book', "Today's bookings", 'Other bookings', 'Profile'] as const

function Services({ businessId, example }: { businessId: string; example: string }) {
  const [list, setList] = useState<Service[]>([])
  const [error, setError] = useState('')
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let active = true
    void (async () => {
      const { data, error } = await supabase.from('services')
        .select('id, name, duration_min, price').eq('business_id', businessId).order('name')
      if (!active) return
      if (error) return setError(error.message)
      setList(data)
    })()
    return () => { active = false }
  }, [businessId, tick])

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const f = new FormData(form)
    const { error } = await supabase.from('services').insert({
      business_id: businessId, name: String(f.get('name')).trim(),
      duration_min: Number(f.get('minutes')), price: Number(f.get('price'))
    })
    setError(error?.message ?? '')
    if (!error) form.reset()
    setTick(t => t + 1)
  }

  async function remove(id: string) {
    const { error } = await supabase.from('services').delete().eq('id', id)
    setError(error ? 'Could not remove it. It may already have bookings.' : '')
    setTick(t => t + 1)
  }

  return (
    <section className="sb-queue">
      <h2>Services</h2>
      <form onSubmit={add}>
        <label>Service name<input name="name" placeholder={example} pattern=".*\S.*" required /></label>
        <label>Duration in minutes<input name="minutes" type="number" min="5" required /></label>
        <label>Price (â‚¹)<input name="price" type="number" min="0" required /></label>
        <button>Add service</button>
      </form>
      {error && <p role="alert">{error}</p>}
      <ul>
        {list.map(s => (
          <li key={s.id}>
            <span>{s.name}, {s.duration_min} min, â‚¹{s.price}</span>
            <button onClick={() => remove(s.id)} aria-label={`Remove ${s.name}`}>Remove</button>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function ShopDashboard({ businessId }: { businessId: string }) {
  const categories = useCategories()
  const [shop, setShop] = useState<Shop>()
  const [tab, setTab] = useState<(typeof TABS)[number]>('Services')

  useEffect(() => {
    let active = true
    void (async () => {
      const { data } = await supabase.from('businesses')
        .select('name, type').eq('id', businessId).single()
      if (active && data) setShop(data as Shop)
    })()
    return () => { active = false }
  }, [businessId])

  if (!shop) return <p>Loading shopâ€¦</p>
  const look = categories.find(c => c.id === shop.type) ?? { name: shop.type, color: '#0f5c46', example: 'Service', worker_label: 'Staff' }

  return (
    <div className="sb-shop" style={{ '--accent': look.color } as CSSProperties}>
      <div className="sb-banner"><h1>{shop.name}</h1><p>{look.name} dashboard for your {look.worker_label.toLowerCase()} team</p></div>
      <nav className="sb-tabs" aria-label="Shop sections">
        {TABS.map(t => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)}
        <button onClick={signOut}>Sign out</button>
      </nav>
      {tab === 'Services' && <Services businessId={businessId} example={look.example} />}
      {tab === 'Slot book' && <ShopSlots businessId={businessId} />}
      {tab === "Today's bookings" && <Staff businessId={businessId} />}
      {tab === 'Other bookings' && <OtherBookings businessId={businessId} />}
      {tab === 'Profile' && <ShopProfile businessId={businessId} onSaved={() => { void supabase.from('businesses').select('name, type').eq('id', businessId).single().then(({ data }) => { if (data) setShop(data as Shop) }) }} />}
    </div>
  )
}
