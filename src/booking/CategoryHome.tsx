import { useCategories } from '../lib/categories';
import { CategoryIcon } from './categories';

interface Props { onPick: (t: string) => void; onMine: () => void }

const steps = [
  ['Choose a service', 'Pick a salon, car wash or clinic near you.'],
  ['Book your time', 'Select a free slot in the next 7 days.'],
  ['Arrive just in time', 'Follow the live queue with your token number.'],
];

export default function CategoryHome({ onPick, onMine }: Props) {
  const categories = useCategories().filter(c => c.active);
  return (
    <div className="sb-home">
      <header className="sb-bar">
        <strong>SlotBook</strong>
        <button type="button" onClick={onMine}>My bookings</button>
      </header>
      <div className="sb-hero">
        <h1>Skip the wait. Book your slot.</h1>
        <p>Reserve a time online and watch your place in the queue.</p>
      </div>
      <main className="sb sb-wide">
        <h2>What would you like to book?</h2>
        <ul className="sb-tiles">
          {categories.map((c) => (
            <li key={c.id}>
              <button type="button" className="sb-card sb-tile" onClick={() => onPick(c.id)}>
                <span className="sb-icon"><CategoryIcon id={c.id} /></span>
                <strong>{c.name}</strong>
                <small>{c.hint}</small>
                <b>View {c.plural.toLowerCase()} →</b>
              </button>
            </li>
          ))}
        </ul>
        <h2>How it works</h2>
        <ol className="sb-steps">
          {steps.map(([title, text]) => (
            <li key={title}><strong>{title}</strong><span>{text}</span></li>
          ))}
        </ol>
      </main>
    </div>
  );
}
