import Dexie, { type Table } from 'dexie';
import type { Business, Service } from './types';

// Shared database: add the write queue here with db.version(2)
export const db = new Dexie('slotbook') as Dexie & {
  businesses: Table<Business, string>;
  services: Table<Service, string>;
};
db.version(1).stores({ businesses: 'id', services: 'id, business_id' });

