export interface Business {
  id: string;
  name: string;
  type: 'salon' | 'clinic' | 'carwash';
  city: string;
  lat: number;
  lng: number;
  open_time: string;
  close_time: string;
}

export interface Service {
  id: string;
  business_id: string;
  name: string;
  duration_min: number;
  price: number;
}
