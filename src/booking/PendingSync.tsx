import { useEffect, useRef, useState } from 'react';
import { liveQuery } from 'dexie';
import { queueDb, type Queued } from '../lib/queueWrite';

export default function PendingSync() {
  const [writes, setWrites] = useState<Queued[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const sub = liveQuery(() => queueDb.writes.toArray()).subscribe({ next: setWrites });
    return () => sub.unsubscribe();
  }, []);

  const waiting = writes.filter((w) => !w.failed).length;
  const failed = writes.find((w) => w.failed);

  useEffect(() => {
    if (failed && !dialog.current?.open) dialog.current?.showModal();
    if (!failed) dialog.current?.close();
  }, [failed]);

  function dismiss() {
    if (failed) void queueDb.writes.delete(failed.seq!);
  }

  return (
    <>
      <div role="status" style={{ textAlign: 'center' }}>
        {waiting > 0 && <p><strong>Pending sync: {waiting}</strong></p>}
      </div>
      <dialog ref={dialog} aria-labelledby="fail-title" onCancel={(e) => { e.preventDefault(); dismiss(); }}
        style={{ border: 0, borderRadius: '1rem', padding: '1.5rem', width: 'min(90vw, 24rem)', textAlign: 'center' }}>
        <h2 id="fail-title" style={{ margin: 0, color: '#0f5c46' }}>That didn’t go through</h2>
        <p>{failed?.label}: {failed?.failed}</p>
        <button type="button" onClick={dismiss}
          style={{ minHeight: 44, padding: '0 2rem', border: 0, borderRadius: '.6rem', background: '#0f5c46', color: '#fff', font: 'inherit', cursor: 'pointer' }}>
          OK
        </button>
      </dialog>
    </>
  );
}