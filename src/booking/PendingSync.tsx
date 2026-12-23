import { useEffect, useState } from 'react';
import { liveQuery } from 'dexie';
import { queueDb, type Queued } from '../lib/queueWrite';

export default function PendingSync() {
  const [writes, setWrites] = useState<Queued[]>([]);

  useEffect(() => {
    const sub = liveQuery(() => queueDb.writes.toArray()).subscribe({ next: setWrites });
    return () => sub.unsubscribe();
  }, []);

  const waiting = writes.filter((w) => !w.failed).length;

  return (
    <div role="status" style={{ textAlign: 'center' }}>
      {waiting > 0 && <p><strong>Pending sync: {waiting}</strong></p>}
      {writes.filter((w) => w.failed).map((w) => (
        <p key={w.seq}>
          {w.label} failed: {w.failed}{' '}
          <button type="button" onClick={() => void queueDb.writes.delete(w.seq!)}>Dismiss</button>
        </p>
      ))}
    </div>
  );
}
