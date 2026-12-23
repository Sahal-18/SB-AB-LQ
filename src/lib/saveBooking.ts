import { supabase } from './supabase';
import { queueWrite } from './queueWrite'; // use your team's actual path

export interface NewBooking {
  id: string;
  business_id: string;
  service_id: string;
  customer_name: string;
  starts_at: string;
  ends_at: string;
}

export async function saveBooking(booking: NewBooking) {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) return { ok: false, message: 'Sign in to book.' };

  const { id, ...values } = booking;
  await queueWrite({
    table: 'bookings', action: 'insert', rowId: id,
    values: { ...values, user_id: userId },
    label: `Booking at ${new Date(values.starts_at).toLocaleString('en-IN')}`,
  });
  return { ok: true, message: '' };
}