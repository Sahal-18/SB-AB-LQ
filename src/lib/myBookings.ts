export interface MyBooking {
  id: string;
  business_id: string;
  businessName: string;
  serviceName: string;
  starts_at: string;
  token: number;
  customerName?: string;
  status?: string;
  queued?: boolean;
}

const KEY = 'myBookings';

// Bookings made on this phone
export function getMyBookings(): MyBooking[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]');
  } catch {
    return [];
  }
}

export function rememberBooking(booking: MyBooking) {
  try {
    const all = getMyBookings().filter((b) => b.id !== booking.id);
    localStorage.setItem(KEY, JSON.stringify([booking, ...all]));
    window.dispatchEvent(new Event('mybookings'));
  } catch {
    // storage blocked: the booking is still saved in Supabase
  }
}

export function markBookingSynced(id: string, token: number, status: string) {
  try {
    const all = getMyBookings().map((b) => (b.id === id ? { ...b, token, status, queued: false } : b));
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
}
