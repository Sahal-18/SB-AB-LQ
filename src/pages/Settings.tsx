import { useCallback, useEffect, useState } from 'react'
// import { useLiveQuery } from 'dexie-react-hooks'
// import { flush, syncDb, type QueuedWrite } from '../lib/outbox'

const size = (bytes: number) =>
  bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`

const card = 'animate-fade-up rounded-2xl border border-gray-100 bg-white p-5 shadow-sm'

export default function Settings() {
  const supported = !!navigator.storage?.persist
  const [online, setOnline] = useState(navigator.onLine)
  const [persisted, setPersisted] = useState(false)
  const [usage, setUsage] = useState(0)
  const [quota, setQuota] = useState(0)
  const [message, setMessage] = useState('')
  // const [syncing, setSyncing] = useState(false)
  // const items = useLiveQuery(() => syncDb.outbox.orderBy('id').toArray(), [], [] as QueuedWrite[])
  // const pending = items.filter((i: QueuedWrite) => i.state === 'pending').length
  const percent = quota ? (usage / quota) * 100 : 0

  const refresh = useCallback(async () => {
    if (navigator.storage?.persisted) setPersisted(await navigator.storage.persisted())
    if (navigator.storage?.estimate) {
      const e = await navigator.storage.estimate()
      setUsage(e.usage ?? 0)
      setQuota(e.quota ?? 0)
    }
  }, [])
  useEffect(() => { void refresh() }, [refresh])

  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  async function keep() {
    const granted = await navigator.storage.persist()
    setMessage(granted ? '' : 'The browser declined. Install the app, then try again.')
    await refresh()
  }

  // async function syncNow() {
  //   setSyncing(true)
  //   try {
  //     await flush()
  //     await refresh()
  //   } finally {
  //     setSyncing(false)
  //   }
  // }

  return (
    <div className="mx-auto w-full max-w-xl space-y-4 p-4 text-left">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <span className={`flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium ${online ? 'bg-teal-50 text-teal-700' : 'bg-amber-50 text-amber-700'}`}>
          <span className={`h-2 w-2 rounded-full ${online ? 'bg-teal-500' : 'animate-pulse bg-amber-500'}`} />
          {online ? 'Online' : 'Offline'}
        </span>
      </div>

      <section className={card}>
        <p className="text-sm text-gray-500">Storage used</p>
        <p className="mt-1 text-3xl font-bold text-gray-900">{size(usage)}</p>
        <div role="progressbar" aria-label="Storage used" aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100}
          className="mt-3 h-2.5 overflow-hidden rounded-full bg-gray-100">
          <div className="h-full rounded-full bg-gradient-to-r from-teal-500 to-teal-700 transition-all duration-700"
            style={{ width: `${usage ? Math.max(percent, 2) : 0}%` }} />
        </div>
        {quota > 0 && <p className="mt-2 text-xs text-gray-500">{percent.toFixed(2)}% of {size(quota)} available</p>}

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-gray-100 pt-4">
          <div>
            <p className="font-medium text-gray-900">Persistent storage</p>
            <p className="text-sm text-gray-500">Stops the browser clearing your data when space is low.</p>
          </div>
          {supported && !persisted ? (
            <button onClick={() => void keep()}
              className="shrink-0 cursor-pointer rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition hover:bg-teal-800">
              Turn on
            </button>
          ) : (
            <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-medium ${persisted ? 'bg-teal-50 text-teal-700' : 'bg-gray-100 text-gray-500'}`}>
              {persisted ? '✓ On' : 'Not supported'}
            </span>
          )}
        </div>
        {message && <p role="status" className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-700">{message}</p>}
      </section>

      {/* <section className={card}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold text-gray-900">
            Pending sync
            <span className={`ml-2 rounded-full px-2.5 py-0.5 text-sm ${pending ? 'bg-amber-100 text-amber-800' : 'bg-gray-100 text-gray-500'}`}>{pending}</span>
          </h2>
          <button onClick={() => void syncNow()} disabled={!online || syncing || !pending}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50">
            <span className={syncing ? 'inline-block animate-spin' : 'inline-block'}>↻</span>
            {syncing ? 'Syncing…' : 'Sync now'}
          </button>
        </div>

        {!items.length ? (
          <div className="py-8 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-teal-50 text-xl text-teal-700">✓</span>
            <p className="mt-3 text-sm text-gray-500">Everything is saved.</p>
          </div>
        ) : (
          <ul className="mt-4 space-y-2">
            {items.map((i: QueuedWrite) => (
              <li key={i.id}
                className={`flex items-center gap-3 rounded-xl p-3 text-sm ${i.state === 'conflict' ? 'bg-red-50' : 'bg-gray-50'}`}>
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${i.state === 'conflict' ? 'bg-red-500' : 'bg-amber-400'}`} />
                <div className="mr-auto min-w-0">
                  <p className="truncate font-medium text-gray-900">{i.label}</p>
                  <p className={i.state === 'conflict' ? 'text-red-600' : 'text-gray-500'}>{i.reason ?? 'Waiting to sync'}</p>
                </div>
                {i.state === 'conflict' && (
                  <button onClick={() => void syncDb.outbox.delete(i.id!)}
                    className="cursor-pointer rounded-lg px-3 py-1.5 text-red-700 hover:bg-red-100">Dismiss</button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section> */}
    </div>
  )
}