import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { enableReminders } from '../lib/push';

interface Booking { id: string; business_id: string; starts_at: string; ends_at: string; status: string; token: number }

function beep() {
  try {
    const audio = new AudioContext();
    const tone = audio.createOscillator();
    tone.frequency.value = 880;
    tone.connect(audio.destination);
    tone.start();
    tone.stop(audio.currentTime + 0.4);
    tone.onended = () => void audio.close();
  } catch {
    // sound is not available
  }
}

export default function TurnAlert() {
  const [alert, setAlert] = useState<{ title: string; text: string } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const shown = useRef(new Set<string>());

  useEffect(() => {
    // re-register silently if this device already allowed notifications
    if ('Notification' in window && Notification.permission === 'granted') void enableReminders();

    async function check(changed: Booking) {
      const { data: auth } = await supabase.auth.getSession();
      const userId = auth.session?.user.id;
      if (!userId) return;

      const day = new Date(changed.starts_at);
      day.setHours(0, 0, 0, 0);
      if (day.toDateString() !== new Date().toDateString()) return;
      const end = new Date(day);
      end.setDate(end.getDate() + 1);

      const { data } = await supabase.from('bookings')
        .select('id, business_id, starts_at, ends_at, status, token, user_id, services(name), businesses(name)')
        .eq('business_id', changed.business_id)
        .gte('starts_at', day.toISOString()).lt('starts_at', end.toISOString());
      const rows = (data ?? []) as unknown as (Booking & { user_id: string; services: { name: string }; businesses: { name: string } })[];

      for (const mine of rows.filter((r) => r.user_id === userId)) {
        const ahead = rows.filter((r) => r.starts_at < mine.starts_at &&
          (r.status === 'serving' || (r.status === 'booked' && Date.parse(r.ends_at) > Date.now())));
        const movedUp = changed.starts_at < mine.starts_at;
        let next: { title: string; text: string } | null = null;

        if (mine.status === 'serving') {
          next = { title: 'It’s your turn', text: `Token ${mine.token}, please go in now.` };
        } else if (mine.status === 'booked' && movedUp && !ahead.length) {
          next = { title: 'Your turn is now', text: `Token ${mine.token}, please come to the counter.` };
        } else if (mine.status === 'booked' && movedUp && ahead.length === 1 && ahead[0].status === 'serving') {
          next = { title: 'You’re next', text: `Token ${mine.token}, please be ready.` };
        }

        const key = `${mine.id}-${next?.title}`;
        if (next && !shown.current.has(key)) {
          shown.current.add(key);
          const at = new Date(mine.starts_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
          setAlert({ title: next.title, text: `${mine.services.name} at ${mine.businesses.name}, ${at}. ${next.text}` });
          beep();
          navigator.vibrate?.(300);
        }
      }
    }

    const channel = supabase.channel('turn-alert')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'bookings' },
        (payload) => void check(payload.new as Booking))
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, []);

  useEffect(() => {
    if (alert && !dialog.current?.open) dialog.current?.showModal();
  }, [alert]);

  return (
    <dialog ref={dialog} aria-labelledby="turn-title" onClose={() => setAlert(null)}
      style={{ margin: 'auto', border: 0, borderRadius: '1rem', padding: '1.5rem', width: 'min(90vw, 22rem)', textAlign: 'center' }}>
      <h2 id="turn-title" style={{ margin: 0, color: '#0f5c46' }}>{alert?.title}</h2>
      <p>{alert?.text}</p>
      <button type="button" onClick={() => dialog.current?.close()}
        style={{ minHeight: 44, padding: '0 2rem', border: 0, borderRadius: '.6rem', background: '#0f5c46', color: '#fff', font: 'inherit', cursor: 'pointer' }}>
        OK
      </button>
    </dialog>
  );
}