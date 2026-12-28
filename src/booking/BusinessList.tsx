import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { db } from '../lib/db';
import { useCached } from '../lib/useCached';
import type { Business } from '../lib/types';
import { useCategories } from '../lib/categories';

interface Props {
  category: string;
  onBack: () => void;
  onSelect: (b: Business) => void;
}

type Point = { lat: number; lng: number };

function km(a: Point, b: Point) {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 +
    Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
// "09:00:00" -> "9:00 am"
const clock = (t: string) =>
  new Date(`2000-01-01T${t}`).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
export default function BusinessList({ category, onBack, onSelect }: Props) {
  const categories = useCategories();
  const { rows, loading, error } = useCached<Business>(
    () => db.businesses.toArray(),
    () => supabase.from('businesses').select('*').order('name'),
    db.businesses, 'all'
  );
  const [city, setCity] = useState('');
  const [here, setHere] = useState<Point | null>(null);
  const [geoMsg, setGeoMsg] = useState('');

  function nearMe() {
    if (!('geolocation' in navigator)) {
      setGeoMsg('Location is not supported here. Search by city instead.');
      return;
    }
    setGeoMsg('Finding you…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setHere({ lat: coords.latitude, lng: coords.longitude });
        setGeoMsg('Sorted by distance.');
      },
      () => setGeoMsg('Could not get your location. Search by city instead.'),
      { timeout: 10000 }
    );
  }

  let list = rows.filter((b) => b.type === category && b.city.toLowerCase().includes(city.trim().toLowerCase()));
  if (here) list = [...list].sort((a, b) => km(here, a) - km(here, b));

  return (
    <main className="sb">
      <button type="button" className="sb-back" onClick={onBack}>← Back</button>
      <header className="sb-header">
        <h1>{categories.find((c) => c.id === category)?.plural}</h1>
      </header>
      <div className="sb-tools">
        <label>City
          <input type="search" value={city} onChange={(e) => setCity(e.target.value)} />
        </label>
        <button type="button" onClick={nearMe}>Near me</button>
      </div>
      <p role="status">{loading ? 'Loading…' : error || geoMsg}</p>
      <ul>
        {list.map((b) => (
          <li key={b.id}>
            <button type="button" className="sb-card" onClick={() => onSelect(b)}>
              <strong>{b.name}</strong>
             <span>{b.city}{here && `, ${km(here, b).toFixed(1)} km`}</span>
             <span>Open {clock(b.open_time)} to {clock(b.close_time)}</span>
            </button>
          </li>
        ))}
      </ul>
      {!loading && !list.length && <p>No businesses found. Try another city.</p>}
    </main>
  );
}