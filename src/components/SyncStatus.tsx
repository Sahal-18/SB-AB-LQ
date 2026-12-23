import { useLiveQuery } from 'dexie-react-hooks'
import { syncDb } from '../lib/outbox'

export default function SyncStatus() {
  const pending = useLiveQuery(() => syncDb.outbox.where('state').equals('pending').count(), [], 0)
  const conflicts = useLiveQuery(() => syncDb.outbox.where('state').equals('conflict').count(), [], 0)
  if (!pending && !conflicts) return null
  return (
    <span role="status" className="inline-flex gap-2 text-sm">
      {pending > 0 && <span className="rounded-full bg-amber-300 px-3 py-0.5 text-gray-900">Pending sync: {pending}</span>}
      {conflicts > 0 && <span className="rounded-full bg-red-600 px-3 py-0.5 text-white">Conflicts: {conflicts}</span>}
    </span>
  )
}