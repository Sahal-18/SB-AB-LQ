import { supabase } from '../lib/supabase';
import { db } from '../lib/db';
import { useCached } from '../lib/useCached';
import type { Business, Service } from '../lib/types';

interface Props {
  business: Business;
  onBack: () => void;
  onSelect: (s: Service) => void;
}

export default function ServiceList({ business, onBack, onSelect }: Props) {
  const { rows, loading, error } = useCached<Service>(
    () => db.services.where('business_id').equals(business.id).toArray(),
    () => supabase.from('services').select('*').eq('business_id', business.id).order('name'),
    db.services, business.id
  );

  return (
    <main className="sb">
      <button type="button" className="sb-back" onClick={onBack}>← Back</button>
      <header className="sb-header">
        <h1>{business.name}</h1>
        <p>Choose a service</p>
      </header>
      <p role="status">{loading ? 'Loading…' : error}</p>
      <ul>
        {rows.map((s) => (
          <li key={s.id}>
            <button type="button" className="sb-card" onClick={() => onSelect(s)}>
              <strong>{s.name}</strong>
              <span>{s.duration_min} min, ₹{Number(s.price)}</span>
            </button>
          </li>
        ))}
      </ul>
      {!loading && !rows.length && <p>No services listed yet.</p>}
    </main>
  );
}