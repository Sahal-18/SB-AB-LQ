export const SHOP_TYPES = {
  salon: { title: 'Salon', color: '#8e2f6b', customer: 'Client name', example: 'Haircut' },
  clinic: { title: 'Clinic', color: '#1d5fa8', customer: 'Patient name', example: 'Consultation' },
  carwash: { title: 'Car wash', color: '#0b6e69', customer: 'Name and vehicle number', example: 'Full wash' }
}

export type ShopType = keyof typeof SHOP_TYPES