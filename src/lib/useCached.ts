import { useEffect, useState } from 'react';
import type { Table } from 'dexie';

interface State<T> {
  rows: T[];
  loading: boolean;
  error: string;
}

// Show saved rows at once, then refresh from Supabase
export function useCached<T>(
  readLocal: () => PromiseLike<T[]>,
  fetchRemote: () => PromiseLike<{ data: T[] | null; error: unknown }>,
  table: Table<T, string>,
  key: string
) {
  const [state, setState] = useState<State<T>>({ rows: [], loading: true, error: '' });

  useEffect(() => {
    let live = true;
    setState({ rows: [], loading: true, error: '' });
    (async () => {
      const saved = await Promise.resolve(readLocal()).catch((): T[] => []);
      if (live && saved.length) setState({ rows: saved, loading: false, error: '' });
      const { data, error } = await fetchRemote();
      if (!error && data) await table.bulkPut(data).catch(() => {});
      if (!live) return;
      if (!error && data) setState({ rows: data, loading: false, error: '' });
      else setState({
        rows: saved, loading: false,
        error: saved.length ? 'Showing saved data.' : 'Could not load. Check your connection and reopen.',
      });
    })();
    return () => { live = false; };
  }, [key]);

  return state;
}
