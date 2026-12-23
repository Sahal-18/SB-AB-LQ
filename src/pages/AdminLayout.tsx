import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAdminData, type Category } from './admin/data'
import Dashboard from './admin/Dashboard'
import Shops from './admin/Shops'
import Users from './admin/Users'
import Profile from './admin/Profile'
import SyncStatus from '../components/SyncStatus'

const pages = ['Dashboard', 'Shops', 'User accounts', 'Admin profile'] as const
type Page = (typeof pages)[number]

export default function AdminLayout({ name }: { name: string }) {
  const [page, setPage] = useState<Page>('Dashboard')
  const [category, setCategory] = useState<Category>('all')
  const { shops, users, loading, error, setError, load } = useAdminData()

  return (
    <div className="flex min-h-dvh flex-col bg-gray-50 text-left md:flex-row">
      <aside className="flex gap-1 overflow-x-auto bg-teal-900 p-3 md:w-60 md:shrink-0 md:flex-col md:p-4">
        <strong className="mb-4 hidden text-lg text-white md:block">SlotBook Admin</strong>
        <SyncStatus />
        {pages.map(p => (
          <button key={p} onClick={() => setPage(p)} aria-current={page === p ? 'page' : undefined}
            className="cursor-pointer whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm text-teal-100 transition hover:bg-teal-800 aria-[current=page]:bg-white aria-[current=page]:text-teal-900">
            {p}
          </button>
        ))}
        
        <button onClick={() => void supabase.auth.signOut()}
          className="cursor-pointer whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm text-red-200 hover:bg-teal-800 md:mt-auto">
          Sign out
        </button>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">{page}</h1>
          <button onClick={() => void load()} className="cursor-pointer rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700">Refresh</button>
        </div>
        {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {loading ? <p className="text-gray-500">Loading…</p> : (
          <>
            {page === 'Dashboard' && <Dashboard shops={shops} users={users} category={category} onCategory={setCategory} />}
            {page === 'Shops' && <Shops shops={shops} users={users} category={category} onCategory={setCategory} reload={load} onError={setError} />}
            {page === 'User accounts' && <Users users={users} reload={load} onError={setError} />}
            {page === 'Admin profile' && <Profile name={name} />}
          </>
        )}
      </main>
    </div>
  )
}
