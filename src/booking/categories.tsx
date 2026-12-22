import type { Business } from '../lib/types';

export type BusinessType = Business['type'];

const icon = (d: string) => (
  <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

export const categories = [
  { type: 'salon' as const, label: 'Salon', title: 'Salons', hint: 'Haircuts and facials',
    icon: icon('M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.1 8.1 20 20M8.1 15.9 20 4') },
  { type: 'carwash' as const, label: 'Car wash', title: 'Car washes', hint: 'Washing and detailing',
    icon: icon('M5 17H3v-5l2-5h14l2 5v5h-2M3 12h18M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM9 17h6') },
  { type: 'clinic' as const, label: 'Clinic', title: 'Clinics', hint: 'Consultations and check-ups',
    icon: icon('M9 3h6v6h6v6h-6v6H9v-6H3V9h6z') },
];