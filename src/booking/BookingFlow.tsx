import { useEffect, useState } from 'react';
import MyBookings from './MyBookings';
import CategoryHome from './CategoryHome';
import BusinessList from './BusinessList';
import SlotPicker from './SlotPicker';
import ServiceList from './ServiceList';
import CarWashBooking from '../pages/CarWashBooking';
import './booking.css';
import type { Business, Service } from '../lib/types';

export default function BookingFlow() {
  // the shop a visitor chose before logging in
  const [picked] = useState<Business | null>(
    () => JSON.parse(sessionStorage.getItem('pickedShop') ?? 'null'));
  const [category, setCategory] = useState<string | null>(picked?.type ?? null);
  const [business, setBusiness] = useState<Business | null>(picked);
  const [service, setService] = useState<Service | null>(null);

  useEffect(() => { sessionStorage.removeItem('pickedShop'); }, []);

  // a push notification opens /queue
  const [mine, setMine] = useState(() =>
    window.location.pathname === '/queue' ||
    new URLSearchParams(window.location.search).get('tab') === 'bookings');

  function goHome() {
    setMine(false);
    setCategory(null);
    setBusiness(null);
    setService(null);
  }

  if (!mine && !category) return <CategoryHome onPick={setCategory} onMine={() => setMine(true)} />;

  let screen;
  if (mine) {
    screen = <MyBookings onBack={() => setMine(false)} />;
  } else if (!business) {
    screen = <BusinessList category={category!} onSelect={setBusiness} onBack={() => setCategory(null)} />;
  } else if (!service) {
    screen = <ServiceList business={business} onSelect={setService} onBack={() => setBusiness(null)} />;
  } else if (business.type === 'carwash' || business.type === 'salon') {
    screen = <CarWashBooking businessId={business.id} serviceId={service.id}
      salon={business.type === 'salon'} onBack={() => setService(null)} />;
  } else {
    screen = <SlotPicker business={business} service={service} onBack={() => setService(null)} />;
  }

  return (
    <div className="sb-home sb-inner">
      <header className="sb-bar">
        <button type="button" className="sb-brand" onClick={goHome}>SlotBook</button>
        <button type="button" onClick={() => setMine(true)}>My bookings</button>
      </header>
      {screen}
    </div>
  );
}