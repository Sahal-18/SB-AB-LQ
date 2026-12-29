export type ShopType = 'salon' | 'clinic' | 'carwash'

export interface Look {
  title: string
  tagline: string
  color: string
  customer: string
  bookingsTab: string
  presets: [name: string, minutes: number, price: number][]
}

export const SHOP_TYPES: Record<ShopType, Look> = {
  salon: {
    title: 'Salon', tagline: 'Chairs, stylists and appointments',
    color: '#8e2f6b', customer: 'Client name', bookingsTab: 'Appointments',
    presets: [['Haircut', 30, 200], ['Beard trim', 15, 100], ['Facial', 45, 600], ['Hair colour', 60, 900]]
  },
  clinic: {
    title: 'Clinic', tagline: 'Time slots and patient visits',
    color: '#1d5fa8', customer: 'Patient name', bookingsTab: 'Patients',
    presets: [['Consultation', 15, 300], ['Follow-up', 10, 150], ['Dental cleaning', 30, 800], ['Vaccination', 10, 500]]
  },
  carwash: {
    title: 'Car wash', tagline: 'Wash bay bookings',
    color: '#0b6e69', customer: 'Name and vehicle number', bookingsTab: 'Vehicles',
    presets: [['Bike wash', 20, 100], ['Car exterior wash', 30, 300], ['Full wash', 60, 600], ['Interior cleaning', 45, 500]]
  }
}