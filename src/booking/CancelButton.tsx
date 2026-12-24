import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

interface Props { bookingId: string; businessId: string; startsAt: string }

export default function CancelButton({ bookingId, businessId, startsAt }: Props) {
  const [cutoff, setCutoff] = useState<number | null>(null);
  const [error, setError] = useState('');

   useEffect(() => {
    supabase.from('businesses').select('cancel_cutoff_min').eq('id', businessId).single()
      .then(({ data, error }) => {
        if (error) console.warn('Cut-off not loaded:', error.message);
        setCutoff(data?.cancel_cutoff_min ?? 60);
      });
  }, [businessId]);

  if (cutoff === null) return null;
  const deadline = Date.parse(startsAt) - cutoff * 60000;
  const until = new Date(deadline).toLocaleString('en-IN',
    { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

  async function cancel() {
    if (!window.confirm('Cancel this booking?')) return;
    const { data, error } = await supabase.from('bookings')
      .update({ status: 'cancelled' })
      .eq('id', bookingId).eq('status', 'booked')
      .select('id');
    setError(error ? error.message : data?.length ? '' : 'Could not cancel this booking.');
  }

  if (Date.now() > deadline) return <p>Cancellation closed on {until}.</p>;

  return (
    <>
      <p>You can cancel until {until}.</p>
      <button type="button" onClick={cancel}>Cancel booking</button>
      <p role="alert">{error}</p>
    </>
  );
}