import Dexie, { type Table } from 'dexie';
import { supabase } from './supabase';

export interface Write {
  table: string;
  action: 'insert' | 'update';
  rowId: string;
  values: Record<string, unknown>;
  expect?: Record<string, string>; // update only if the row still looks like this
  label: string;
}
export type Queued = Write & { seq?: number; failed?: string };

// Its own database, so it cannot clash with the cache in db.ts
export const queueDb = new Dexie('slotbook-queue') as Dexie & { writes: Table<Queued, number> };
queueDb.version(1).stores({ writes: '++seq' });

// Errors that retrying will not fix
const rejected: Record<string, string> = {
  '23P01': 'that slot was taken first. Please choose another.',
  '23514': 'the details were not accepted.',
  '23502': 'some details were missing.',
  '23503': 'the business or service no longer exists.',
  '42501': 'you are not allowed to do this.',
};

async function send(w: Queued) {
  if (w.action === 'insert') {
    const { error } = await supabase.from(w.table).insert({ id: w.rowId, ...w.values });
    // 23505: an earlier attempt already saved this row
    return error && error.code !== '23505' ? error.code || 'offline' : '';
  }
  let query = supabase.from(w.table).update(w.values).eq('id', w.rowId);
  for (const [column, value] of Object.entries(w.expect ?? {})) query = query.eq(column, value);
  const { data, error } = await query.select('id');
  if (error) return error.code || 'offline';
  return data.length ? '' : 'conflict';
}

async function run() {
  if (!navigator.onLine) return;
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) return;
  for (const w of await queueDb.writes.orderBy('seq').toArray()) {
    if (w.failed || (w.values.user_id && w.values.user_id !== userId)) continue;
    const code = await send(w);
    if (!code) await queueDb.writes.delete(w.seq!);
    else if (code === 'conflict') await queueDb.writes.update(w.seq!, { failed: 'it was already changed elsewhere.' });
    else if (rejected[code]) await queueDb.writes.update(w.seq!, { failed: rejected[code] });
    else break; // network or temporary problem: try again later
  }
}

// One sync at a time, in the order saved
let chain: Promise<void> = Promise.resolve();
export function syncNow() {
  chain = chain.then(run).catch(console.error);
  return chain;
}

export async function queueWrite(write: Write) {
  await queueDb.writes.add(write); // saved on the device first
  void syncNow();
}

window.addEventListener('online', () => void syncNow());
supabase.auth.onAuthStateChange(() => { setTimeout(() => void syncNow(), 0); });
setInterval(() => void syncNow(), 30000);