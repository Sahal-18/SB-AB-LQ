import { supabase } from './supabase';

export interface NewBooking {
  id: string;
  business_id: string;
  service_id: string;
  customer_name: string;
  starts_at: string;
  ends_at: string;
}

// The one place bookings are written (the offline queue plugs in here)
export async function saveBooking(booking: NewBooking) {
  const { data, error } = await supabase.from('bookings').insert(booking).select('token').single();
  if (!error) return { token: data.token as number, taken: false, message: '' };
  const taken = error.code === '23P01'; // overlap rule in the database
  return {
    token: null,
    taken,
    message: taken ? 'That slot was just taken. Pick another.' : 'Could not book. Check your connection and try again.',
  };
}
