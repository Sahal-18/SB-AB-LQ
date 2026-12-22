import Dexie from 'dexie'

export const db = new Dexie('slotbook')

// outbox: writes made offline, replayed on Day 2
db.version(1).stores({
  outbox: '++id, type, createdAt',
  bookings: 'id, businessId, startsAt'
})
