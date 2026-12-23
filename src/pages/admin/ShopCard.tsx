import { useState } from 'react'
import type { Shop, Status, User } from './data'

const shown = ['id', 'owner_id', 'name', 'type', 'status', 'address', 'city', 'phone', 'lat', 'lng']

type Props = { shop: Shop; owner?: User; busy: boolean; onDecide: (status: Status) => void; onDelete: () => void }

export default function ShopCard({ shop, owner, busy, onDecide, onDelete }: Props) {
  const [showMap, setShowMap] = useState(false)
  const hasLocation = shop.lat != null && shop.lng != null
  const lat = Number(shop.lat)
  const lng = Number(shop.lng)

  const details: [string, unknown][] = [
    ['Category', shop.type],
    ['Status', shop.status],
    ['Owner', owner?.full_name],
    ['Owner phone', owner?.phone],
    ['Shop phone', shop.phone],
    ['Address', shop.address],
    ['City', shop.city],
    ['Coordinates', hasLocation ? `${lat}, ${lng}` : null],
    ...Object.entries(shop)
      .filter(([key]) => !shown.includes(key))
      .map(([key, value]): [string, unknown] => [key.replaceAll('_', ' '), value]),
  ]
  const phone = shop.phone || owner?.phone

  return (
    <li className="animate-fade-up space-y-4 rounded-xl bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-gray-900">{shop.name}</h2>
      <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
        {details.map(([label, value]) => (
          <div key={label}>
            <dt className="capitalize text-gray-500">{label}</dt>
            <dd className="break-words text-gray-900">
              {value == null || value === '' ? '-' : typeof value === 'object' ? JSON.stringify(value) : String(value)}
            </dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-wrap gap-2 text-sm">
        {phone && (
          <a href={`tel:${phone.replace(/[^+\d]/g, '')}`} className="rounded-lg bg-indigo-600 px-4 py-2 text-white no-underline">
            Call
          </a>
        )}
        {hasLocation ? (
          <>
            <button onClick={() => setShowMap(v => !v)} aria-expanded={showMap}
              className="cursor-pointer rounded-lg border border-gray-300 px-4 py-2 text-gray-700">
              {showMap ? 'Hide map' : 'Show map'}
            </button>
            <a href={`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`} target="_blank" rel="noreferrer"
              className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700 no-underline">
              Open in Google Maps
            </a>
          </>
        ) : <span className="py-2 text-gray-500">No location saved</span>}
        <span className="flex-1" />
        {(shop.status === 'pending' || shop.status === 'rejected') && (
  <button disabled={busy} onClick={() => onDecide('approved')}
    className="cursor-pointer rounded-lg bg-teal-700 px-4 py-2 text-white disabled:opacity-50">Approve</button>
)}
{shop.status === 'pending' && (
  <button disabled={busy} onClick={() => onDecide('rejected')}
    className="cursor-pointer rounded-lg border border-red-300 px-4 py-2 text-red-600 disabled:opacity-50">Reject</button>
)}
{(shop.status === 'approved' || shop.status === 'blocked') && (
  <>
    <button disabled={busy} onClick={() => onDecide(shop.status === 'blocked' ? 'approved' : 'blocked')}
      className="cursor-pointer rounded-lg bg-amber-500 px-4 py-2 text-white disabled:opacity-50">
      {shop.status === 'blocked' ? 'Unblock' : 'Block'}
    </button>
    <button disabled={busy} onClick={onDelete}
      className="cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-white disabled:opacity-50">Delete</button>
  </>
)}
      </div>

      {showMap && hasLocation && (
        <iframe title={`Map showing ${shop.name}`} loading="lazy" className="h-64 w-full rounded-lg border-0"
          src={`https://www.openstreetmap.org/export/embed.html?bbox=${lng - 0.005},${lat - 0.003},${lng + 0.005},${lat + 0.003}&layer=mapnik&marker=${lat},${lng}`} />
      )}
    </li>
  )
}
