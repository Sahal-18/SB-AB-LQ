export type Status = 'waiting' | 'serving' | 'done' | 'no_show'

export interface Booking {
  id: string
  business_id: string
  service_id: string
  slot_at: string
  day: string
  token: number
  minutes: number
  status: Status
  updated_at: string
  booking_contacts?: { name: string } | { name: string }[] | null
}