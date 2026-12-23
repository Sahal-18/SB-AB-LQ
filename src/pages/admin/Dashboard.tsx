import { useEffect, useState } from 'react'
import { type Category, type Shop, type User } from './data'
import Filter from './Filter'

function CountUp({ to }: { to: number }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 700
    const start = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      const p = duration ? Math.min(Math.max((now - start) / duration, 0), 1) : 1
      setN(Math.round(to * (1 - (1 - p) ** 3)))
      if (p < 1) frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [to])
  return <>{n}</>
}

function Bar({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setWidth(total ? (value / total) * 100 : 0))
    return () => cancelAnimationFrame(frame)
  }, [value, total])
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm text-gray-600"><span>{label}</span><span>{value}</span></div>
      <div className="h-2.5 overflow-hidden rounded-full bg-gray-100">
        <div className={`h-full rounded-full transition-all duration-700 motion-reduce:transition-none ${color}`} style={{ width: `${width}%` }} />
      </div>
    </div>
  )
}

const slices = [
  { id: 'salon', label: 'Salon', color: 'text-indigo-500' },
  { id: 'clinic', label: 'Clinic', color: 'text-teal-500' },
  { id: 'carwash', label: 'Car wash', color: 'text-amber-500' },
]

function Donut({ shops, selected }: { shops: Shop[]; selected: Category }) {
  const [drawn, setDrawn] = useState(false)
  const [hovered, setHovered] = useState('')
  useEffect(() => {
    const frame = requestAnimationFrame(() => setDrawn(true))
    return () => cancelAnimationFrame(frame)
  }, [])
  const counts = slices.map(c => ({ ...c, value: shops.filter(s => s.type === c.id).length }))
  const total = counts.reduce((sum, c) => sum + c.value, 0)
  const share = (value: number) => (total ? (value / total) * 100 : 0)
  const active = counts.find(c => c.id === (hovered || selected))

  return (
    <div className="relative mx-auto h-56 w-56">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" role="img"
        aria-label={counts.map(c => `${c.label}: ${c.value}`).join(', ')}>
        <circle cx="50" cy="50" r="40" fill="none" strokeWidth="14" className="stroke-gray-100" />
        {counts.map((c, i) => {
          const start = counts.slice(0, i).reduce((sum, p) => sum + share(p.value), 0)
          const length = drawn ? share(c.value) : 0
          return (
            <circle key={c.id} cx="50" cy="50" r="40" fill="none" stroke="currentColor"
              strokeWidth={active?.id === c.id ? 18 : 14}
              pathLength="100" strokeDasharray={`${length} ${100 - length}`} strokeDashoffset={-start}
              onMouseEnter={() => setHovered(c.id)} onMouseLeave={() => setHovered('')}
              className={`cursor-pointer transition-all duration-500 ease-out motion-reduce:transition-none ${c.color} ${active && active.id !== c.id ? 'opacity-30' : ''}`} />
          )
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold text-gray-900"><CountUp to={active ? active.value : total} /></span>
        <span className="text-sm text-gray-500">{active ? active.label : 'shops'}</span>
        {active && <span className="text-sm text-gray-500">{Math.round(share(active.value))}%</span>}
      </div>
    </div>
  )
}

type Props = { shops: Shop[]; users: User[]; category: Category; onCategory: (c: Category) => void }

export default function Dashboard({ shops, users, category, onCategory }: Props) {
  const list = category === 'all' ? shops : shops.filter(s => s.type === category)
  const count = (status: string) => list.filter(s => s.status === status).length
  const cards = [
    { label: 'Total shops', value: list.length, color: 'text-gray-900' },
    { label: 'Approved', value: count('approved'), color: 'text-teal-700' },
    { label: 'Pending', value: count('pending'), color: 'text-amber-600' },
    { label: 'Rejected', value: count('rejected'), color: 'text-red-600' },
    { label: 'Blocked', value: count('blocked'), color: 'text-slate-600' },
    { label: 'Customers (all categories)', value: users.filter(u => u.role === 'user').length, color: 'text-indigo-600' },
  ]

  return (
    <div className="space-y-6">
      <Filter value={category} onChange={onCategory} />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {cards.map((c, i) => (
          <div key={c.label} style={{ animationDelay: `${i * 80}ms` }}
            className="animate-fade-up flex flex-col rounded-xl bg-white p-4 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
            <p className="text-sm text-gray-500">{c.label}</p>
            <p className={`mt-auto pt-2 text-3xl font-bold ${c.color}`}><CountUp to={c.value} /></p>
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="animate-fade-up space-y-4 rounded-xl bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-gray-900">Shops by status</h2>
          <Bar label="Approved" value={count('approved')} total={list.length} color="bg-teal-600" />
          <Bar label="Pending" value={count('pending')} total={list.length} color="bg-amber-500" />
          <Bar label="Rejected" value={count('rejected')} total={list.length} color="bg-red-500" />
          <Bar label="Blocked" value={count('blocked')} total={list.length} color="bg-slate-500" />
        </section>
        <section className="animate-fade-up rounded-xl bg-white p-5 shadow-sm">
          <h2 className="mb-4 font-semibold text-gray-900">Shops by category</h2>
          <Donut shops={shops} selected={category} />
        </section>
      </div>
    </div>
  )
}