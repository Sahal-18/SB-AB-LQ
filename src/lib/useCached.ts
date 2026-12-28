import { useEffect, useState } from 'react';
import type { Table } from 'dexie';

interface State<T> {
  rows: T[];
  loading: boolean;
  error: string;
}

// Online: show fresh data. Offline or very slow: show the saved copy.
export function useCached<T extends { id: string }>(
  readLocal: () => PromiseLike<T[]>,
  fetchRemote: () => PromiseLike<{ data: T[] | null; error: unknown }>,
  table: Table<T, string>,
  key: string
) {
  const [state, setState] = useState<State<T>>({ rows: [], loading: true, error: '' });

  useEffect(() => {
    let live = true;
    let fresh = false;
    setState({ rows: [], loading: true, error: '' });

    async function showSaved(error: string) {
      const saved = await Promise.resolve(readLocal()).catch((): T[] => []);
      if (live && !fresh) setState({ rows: saved, loading: false, error: saved.length ? 'Showing saved data.' : error });
    }

    // don't leave a slow connection waiting more than 4 seconds
    const slow = setTimeout(() => void showSaved(''), 4000);

    (async () => {
      if (!navigator.onLine) return showSaved('You are offline and nothing is saved yet.');
      const { data, error } = await fetchRemote();
      if (error || !data) return showSaved('Could not load. Check your connection.');
      fresh = true;
      if (live) setState({ rows: data, loading: false, error: '' });
      // make the saved copy match the database, including deletions
      const ids = new Set(data.map((row) => row.id));
      const old = await Promise.resolve(readLocal()).catch((): T[] => []);
      await table.bulkDelete(old.filter((row) => !ids.has(row.id)).map((row) => row.id));
      await table.bulkPut(data);
    })()
      .catch(console.error)
      .finally(() => clearTimeout(slow));

    return () => { live = false; clearTimeout(slow); };
  }, [key]);

  return state;
}