import { useState, type CSSProperties } from 'react'
import { SHOP_TYPES, type ShopType } from '../lib/shopTypes'
import Staff from './Staff'
import Services from './Services'
import Bookings from './Bookings'
import BookSlot from './BookSlot'
import ShopSlots from './ShopSlots'
import './queue.css'

type Props = { businessId: string; name: string; type: ShopType }
type Tab = 'queue' | 'schedule' | 'bookings' | 'services' | 'walkin'

export default function ShopPanel({ businessId, name, type }: Props) {
  // Clinics run on a time schedule instead of token numbers.
  const [tab, setTab] = useState<Tab>(type === 'clinic' ? 'schedule' : 'queue')
  const look = SHOP_TYPES[type]
  const tabs: [Tab, string][] = [
    type === 'clinic' ? ['schedule', 'Time schedule'] : ['queue', 'Live queue'],
    ['bookings', look.bookingsTab],
    ['services', 'Services'], ['walkin', 'Walk-in']
  ]

  return (
    <div className="sb-shop" style={{ '--accent': look.color } as CSSProperties}>
      <div className="sb-banner">
        <h1>{name}</h1>
        <p>{look.title}: {look.tagline}</p>
      </div>
      <nav className="sb-tabs" aria-label="Shop sections">
        {tabs.map(([id, label]) => (
          <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>
        ))}
      </nav>
      {tab === 'queue' && <Staff businessId={businessId} />}
      {tab === 'schedule' && <ShopSlots businessId={businessId} />}
      {tab === 'bookings' && <Bookings businessId={businessId} title={look.bookingsTab} />}
      {tab === 'services' && <Services businessId={businessId} presets={look.presets} />}
      {tab === 'walkin' && <BookSlot businessId={businessId} />}
    </div>
  )
}