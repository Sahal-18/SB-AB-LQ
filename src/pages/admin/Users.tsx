import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import type { User } from './data'

type Props = { users: User[]; reload: () => Promise<void>; onError: (message: string) => void }

const roles = [
  { id: 'all', label: 'All roles' },
  { id: 'user', label: 'Customers' },
  { id: 'shop', label: 'Shop owners' },
]

export default function Users({ users, reload, onError }: Props) {
  const [query, setQuery] = useState('')
  const [role, setRole] = useState('all')
  const [status, setStatus] = useState('all')
  const [busyId, setBusyId] = useState('')

  const q = query.toLowerCase()
  const visible = users.filter(u =>
  u.role !== 'admin' &&
  `${u.full_name ?? ''} ${u.phone ?? ''}`.toLowerCase().includes(q) &&
  (role === 'all' || u.role === role) &&
  (status === 'all' || (status === 'blocked') === !!u.blocked))

  async function run(user: User, fn: 'admin_set_blocked' | 'admin_delete_user', question: string) {
    if (!window.confirm(question)) return
    setBusyId(user.id)
    const args = fn === 'admin_set_blocked' ? { target: user.id, block: !user.blocked } : { target: user.id }
    const { error } = await supabase.rpc(fn, args)
    if (error) onError(error.message)
    else await reload()
    setBusyId('')
  }

  const field = 'rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search name or phone"
          aria-label="Search users" className={`w-full max-w-sm ${field}`} />
        <select value={role} onChange={e => setRole(e.target.value)} aria-label="Filter by role" className={field}>
          {roles.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
        </select>
        <select value={status} onChange={e => setStatus(e.target.value)} aria-label="Filter by status" className={field}>
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="blocked">Blocked</option>
        </select>
      </div>
      <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-100 text-gray-600">
            <tr>
              <th className="p-3">Name</th><th className="p-3">Phone</th><th className="p-3">Role</th>
              <th className="p-3">Status</th><th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody className="text-gray-800">
            {visible.map(u => (
              <tr key={u.id} className="border-t border-gray-100">
                <td className="p-3">{u.full_name ?? '-'}</td>
                <td className="p-3">{u.phone ?? '-'}</td>
                <td className="p-3 capitalize">{u.role}</td>
                <td className={`p-3 ${u.blocked ? 'text-red-600' : 'text-teal-700'}`}>{u.blocked ? 'Blocked' : 'Active'}</td>
                <td className="p-3">
                  {u.role !== 'admin' && (
                    <div className="flex gap-2">
                      <button disabled={!!busyId}
                        onClick={() => void run(u, 'admin_set_blocked', `${u.blocked ? 'Unblock' : 'Block'} ${u.full_name ?? 'this user'}?`)}
                        className="cursor-pointer rounded-lg bg-amber-500 px-3 py-1.5 text-white disabled:opacity-50">
                        {u.blocked ? 'Unblock' : 'Block'}
                      </button>
                      <button disabled={!!busyId}
                        onClick={() => void run(u, 'admin_delete_user', `Delete ${u.full_name ?? 'this user'}${u.role === 'shop' ? ' and their shop' : ''} permanently?`)}
                        className="cursor-pointer rounded-lg bg-red-600 px-3 py-1.5 text-white disabled:opacity-50">
                        Delete
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!visible.length && <p className="p-4 text-gray-500">No users found.</p>}
      </div>
    </div>
  )
}