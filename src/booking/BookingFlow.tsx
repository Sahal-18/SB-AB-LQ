import { useState } from 'react';
import BusinessList from './BusinessList';
import ServiceList from './ServiceList';
import './booking.css';
import type { Business, Service } from '../lib/types';

export default function BookingFlow() {
  const [business, setBusiness] = useState<Business | null>(null);
  const [service, setService] = useState<Service | null>(null);

  if (!business) return <BusinessList onSelect={setBusiness} />;
  return (
    <>
      <ServiceList business={business} onSelect={setService}
        onBack={() => { setBusiness(null); setService(null); }} />
      {/* Day 2: replace with <SlotPicker business={business} service={service} /> */}
      {service && <p className="sb" role="status">{service.name} selected. Slots come next.</p>}
    </>
  );
}