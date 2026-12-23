import { categories, type Category } from './data'

export default function Filter({ value, onChange }: { value: Category; onChange: (c: Category) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {categories.map(c => (
        <button key={c.id} aria-pressed={value === c.id} onClick={() => onChange(c.id)}
          className="cursor-pointer rounded-full border border-gray-300 bg-white px-4 py-1.5 text-sm text-gray-700 transition aria-pressed:border-teal-700 aria-pressed:bg-teal-700 aria-pressed:text-white">
          {c.label}
        </button>
      ))}
    </div>
  )
}
