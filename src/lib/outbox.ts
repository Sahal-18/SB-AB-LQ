import Dexie, { type Table } from 'dexie'
import { supabase } from './supabase'


export type Write = {
  table: string
  action: 'insert' | 'update'
  rowId: string
  values: Record<string, unknown>
  /** update only: apply only if the server row still has these values */
  expect?: Record<string, string | number | boolean>
  label: string
}
export type QueuedWrite = Write & {
  id?: number
  userId: string
  state: 'pending' | 'conflict'
  reason?: string
  createdAt: number
}

export const syncDb = new Dexie('slotbook-sync') as Dexie & { outbox: Table<QueuedWrite, number> }
syncDb.version(1).stores({ outbox: '++id, state' })

async function currentUserId() {
  const { data } = await supabase.auth.getSession()
  return data.session?.user.id
}

export async function queueWrite(write: Write) {
  const userId = await currentUserId()
  if (!userId) throw new Error('Sign in first')
  await syncDb.outbox.add({ ...write, userId, state: 'pending', createdAt: Date.now() })
  void flush()
}

// null = saved, 'retry' = try again later, any other string = conflict reason
async function send(w: QueuedWrite): Promise<string | null> {
  const retry = (status: number) => status === 0 || status === 401 || status === 408 || status === 429 || status >= 500

  if (w.action === 'insert') {
    const { error, status } = await supabase.from(w.table).insert({ ...w.values, id: w.rowId })
    if (!error) return null
    if (retry(status)) return 'retry'
    if (error.code === '23505' || error.code === '23P01') {
      // our own earlier attempt may have saved before the connection dropped
      const own = await supabase.from(w.table).select('id').eq('id', w.rowId).maybeSingle()
      if (own.data) return null
      if (own.error) return 'retry'
      return 'Already taken by someone else'
    }
    return error.message
  }

  let query = supabase.from(w.table).update(w.values).eq('id', w.rowId)
  for (const [column, value] of Object.entries(w.expect ?? {})) query = query.eq(column, value)
  const { data, error, status } = await query.select('id')
  if (error) return retry(status) ? 'retry' : error.message
  if (data?.length) return null
  // no row matched: fine if the server already has our values
  let check = supabase.from(w.table).select('id').eq('id', w.rowId)
  for (const [column, value] of Object.entries(w.values)) {
    check = value === null ? check.is(column, null) : check.eq(column, value as string)
  }
  const same = await check.maybeSingle()
  if (same.error) return 'retry'
  return same.data ? null : 'Changed on another device, so the server version was kept'
}

async function drain() {
  const userId = await currentUserId()
  if (!userId) return
  const pending = await syncDb.outbox.where('state').equals('pending').sortBy('id')
  for (const w of pending.filter(p => p.userId === userId)) {
    const result = await send(w)
    if (result === 'retry') return // keep the order; try again later
    if (result === null) await syncDb.outbox.delete(w.id!)
    else await syncDb.outbox.update(w.id!, { state: 'conflict', reason: result })
  }
}

let running: Promise<void> | null = null
let again = false

export function flush(): Promise<void> {
  if (running) {
    again = true
    return running
  }
  const locked = () => (navigator.locks ? navigator.locks.request('slotbook-outbox', drain) : drain())
  running = (async () => {
    do {
      again = false
      if (navigator.onLine) await locked()
    } while (again)
  })().finally(() => { running = null })
  return running
}

export function startSync() {
  window.addEventListener('online', () => void flush())
  setInterval(() => void flush(), 30_000)
  supabase.auth.onAuthStateChange(() => setTimeout(() => void flush(), 0))
  void flush()
}