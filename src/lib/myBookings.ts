export interface MyBooking {
  id: string;
  business_id: string;
  businessName: string;
  serviceName: string;
  starts_at: string;
  token: number;
}

// Bookings made on this phone
export function getMyBookings(): MyBooking[] {
  try {
    return JSON.parse(localStorage.getItem('myBookings') ?? '[]');
  } catch {
    return [];
  }
}

export function rememberBooking(booking: MyBooking) {
  try {
    localStorage.setItem('myBookings', JSON.stringify([...getMyBookings(), booking]));
  } catch {
    // storage blocked: the booking is still saved in Supabase
  }
}
