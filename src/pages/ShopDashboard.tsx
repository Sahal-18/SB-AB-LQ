import { useEffect, useState, type CSSProperties } from 'react'
import { supabase } from '../lib/supabase'
import { SHOP_TYPES, type ShopType } from '../lib/shopTypes'
import Staff from './Staff'
import Services from './Services'
import BookSlot from './BookSlot'
import './queue.css'

type Shop = { name: string; type: ShopType }
const TABS = ['Queue', 'Services', 'Walk-in'] as const

export default function ShopDashboard({ businessId }: { businessId: string }) {
  const [shop, setShop] = useState<Shop>()
  const [tab, setTab] = useState<(typeof TABS)[number]>('Queue')

  useEffect(() => {
    void supabase.from('businesses').select('name, type').eq('id', businessId).single()
      .then(({ data }) => { if (data) setShop(data as Shop) })
  }, [businessId])

  if (!shop) return <p>Loading shop…</p>
  const look = SHOP_TYPES[shop.type]

  return (
    <div className="sb-shop" style={{ '--accent': look.color } as CSSProperties}>
      <div className="sb-banner">
        <h1>{shop.name}</h1>
        <p>{look.title} dashboard</p>
      </div>
      <nav className="sb-tabs" aria-label="Shop sections">
        {TABS.map(t => (
          <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>
        ))}
      </nav>
      {tab === 'Queue' && <Staff businessId={businessId} />}
      {tab === 'Services' && <Services businessId={businessId} example={look.example} />}
      {tab === 'Walk-in' && <BookSlot businessId={businessId} />}
    </div>
  )
}