import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export interface Category {
  id: string
  name: string
  booking_type: 'time'
  worker_label: string
  color: string
  active: boolean
  plural: string
  hint: string
  example: string
}

type Row = Omit<Category, 'plural' | 'hint' | 'example'>

// optional display text; a new category works without an entry here
const extras: Record<string, Partial<Category>> = {
  salon: { plural: 'Salons', hint: 'Haircuts and facials', example: 'Facial' },
  carwash: { plural: 'Car washes', hint: 'Washing and detailing', example: 'Full wash' },
  clinic: { plural: 'Clinics', hint: 'Time-slot consultations and check-ups', example: 'Consultation' },
}

const full = (row: Row): Category =>
  ({ plural: row.name, hint: '', example: 'Service', ...extras[row.id], ...row, booking_type: 'time' })

// last loaded list, so it also shows offline
function saved(): Category[] {
  try {
    return JSON.parse(localStorage.getItem('categories') ?? '[]')
  } catch {
    return []
  }
}

export function useCategories() {
  const [list, setList] = useState<Category[]>(saved)
  useEffect(() => {
    supabase.from('categories').select('id, name, booking_type, worker_label, color, active').order('name').then(({ data }) => {
      if (!data) return
      const rows = data.map(full)
      setList(rows)
      try { localStorage.setItem('categories', JSON.stringify(rows)) } catch { /* storage blocked */ }
    })
  }, [])
  return list
}
