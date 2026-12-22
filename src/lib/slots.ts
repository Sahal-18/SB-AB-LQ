export interface Range { starts_at: string; ends_at: string }

export function nextDays(count = 7) {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    d.setHours(0, 0, 0, 0);
    return d;
  });
}

// "09:00:00" on a given day
function at(day: Date, time: string) {
  const [h, m] = time.split(':').map(Number);
  const d = new Date(day);
  d.setHours(h, m, 0, 0);
  return d;
}

export function makeSlots(day: Date, open: string, close: string, minutes: number, booked: Range[]) {
  const slots: { start: Date; end: Date; taken: boolean }[] = [];
  const last = at(day, close).getTime();
  const step = minutes * 60000;
  for (let t = at(day, open).getTime(); t + step <= last; t += step) {
    if (t <= Date.now()) continue;
    const taken = booked.some((b) => t < Date.parse(b.ends_at) && t + step > Date.parse(b.starts_at));
    slots.push({ start: new Date(t), end: new Date(t + step), taken });
  }
  return slots;
}
