import { supabase } from './supabase';
import { queueWrite } from './queueWrite';
import { rememberBooking } from './myBookings';

export interface NewBooking {
  id: string;
  business_id: string;
  service_id: string;
  customer_name: string;
  starts_at: string;
  ends_at: string;
}

export async function saveBooking(
  booking: NewBooking,
  meta: { businessName: string; serviceName: string }
) {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) return { ok: false as const, queued: false, message: 'Sign in to book.' };

  const { id, ...values } = booking;
  await queueWrite({
    table: 'bookings', action: 'insert', rowId: id,
    values: { ...values, user_id: userId },
    label: `Booking at ${new Date(values.starts_at).toLocaleString('en-IN')}`,
  });
  rememberBooking({
    id,
    business_id: booking.business_id,
    businessName: meta.businessName,
    serviceName: meta.serviceName,
    starts_at: booking.starts_at,
    token: 0,
    customerName: booking.customer_name,
    status: 'booked',
    queued: true,
  });
  return { ok: true as const, queued: !navigator.onLine, message: '' };
}