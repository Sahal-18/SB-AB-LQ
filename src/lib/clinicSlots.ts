export type Range = { starts_at: string; ends_at: string }
export type Slot = { start: number; end: number; state: 'available' | 'booked' | 'waiting' }

const FIVE_MIN = 5 * 60000

// One dentist: all services share one calendar and slots run back to back
export function makeClinicSlots(open: number, close: number, minutes: number, booked: Range[], now = Date.now()) {
  const busy = booked
    .map(b => ({ start: Date.parse(b.starts_at), end: Date.parse(b.ends_at) }))
    .sort((a, b) => a.start - b.start)
  const slots: Slot[] = busy.map(b => ({ ...b, state: 'booked' }))
  const length = minutes * 60000
  if (length <= 0) return slots

  let first = true
  let t = Math.max(open, Math.ceil(now / FIVE_MIN) * FIVE_MIN)
  while (t + length <= close) {
    const clash = busy.find(b => t < b.end && t + length > b.start)
    if (clash) {
      t = clash.end // carry on right after that patient
      continue
    }
    slots.push({ start: t, end: t + length, state: first ? 'available' : 'waiting' })
    first = false
    t += length
  }
  return slots.sort((a, b) => a.start - b.start)
}