import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import type { Category, Shop, Status, User } from './data'
import Filter from './Filter'
import ShopCard from './ShopCard'

type Props = {
  shops: Shop[]
  users: User[]
  category: Category
  onCategory: (c: Category) => void
  reload: () => Promise<void>
  onError: (message: string) => void
}

const tabs: Status[] = ['pending', 'approved', 'rejected']

export default function Shops({ shops, users, category, onCategory, reload, onError }: Props) {
  const [tab, setTab] = useState<Status>('pending')
  const [busyId, setBusyId] = useState('')
  const list = category === 'all' ? shops : shops.filter(s => s.type === category)
  // blocked shops stay in the Approved tab so they can be unblocked
  const inTab = (s: Shop, t: Status) => s.status === t || (t === 'approved' && s.status === 'blocked')
  const visible = list.filter(s => inTab(s, tab))

  async function decide(shop: Shop, status: Status) {
    if (status === 'rejected' && !window.confirm(`Reject ${shop.name}?`)) return
    if (status === 'blocked' && !window.confirm(`Block ${shop.name}?`)) return
    setBusyId(shop.id)
    const { data, error } = await supabase.from('businesses').update({ status }).eq('id', shop.id).select('id')
    if (error || !data?.length) onError(error?.message ?? 'Not updated. Check your admin access.')
    else await reload()
    setBusyId('')
  }

  async function remove(shop: Shop) {
  if (!window.confirm(`Delete ${shop.name} and its owner's account permanently?`)) return
  setBusyId(shop.id)
  const { error } = await supabase.rpc('admin_delete_shop', { shop_id: String(shop.id) })
  if (error) onError(error.message)
  else await reload()
  setBusyId('')
}

  return (
    <div className="space-y-4">
      <Filter value={category} onChange={onCategory} />
      <div className="flex gap-4 border-b border-gray-200">
        {tabs.map(t => (
          <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}
            className="cursor-pointer border-b-2 border-transparent pb-2 text-sm capitalize text-gray-500 aria-pressed:border-teal-700 aria-pressed:font-semibold aria-pressed:text-teal-700">
            {t} ({list.filter(s => inTab(s, t)).length})
          </button>
        ))}
      </div>
      {!visible.length && <p className="text-gray-500">No {tab} shops.</p>}
      <ul className="space-y-3">
        {visible.map(s => (
          <ShopCard key={s.id} shop={s} owner={users.find(u => u.id === s.owner_id)}
            busy={!!busyId} onDecide={status => void decide(s, status)} onDelete={() => void remove(s)} />
        ))}
      </ul>
    </div>
  )
}