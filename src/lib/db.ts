import Dexie, { type EntityTable } from 'dexie'


export interface OutboxItem {
  id: number
  type: string
  createdAt: number
}

export interface Booking {
  id: string
  businessId: string
  startsAt: string
}

export const db = new Dexie('slotbook') as Dexie & {
  outbox: EntityTable<OutboxItem, 'id'>
  bookings: EntityTable<Booking, 'id'>
}

// outbox: writes made offline, replayed on Day 2
db.version(1).stores({
  outbox: '++id, type, createdAt',
  bookings: 'id, businessId, startsAt'
})
