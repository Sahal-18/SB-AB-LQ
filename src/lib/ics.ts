const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
const clean = (s: string) => s.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');

export function downloadIcs(id: string, title: string, place: string, start: Date, end: Date) {
  const text = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SlotBook//EN', 'BEGIN:VEVENT',
    `UID:${id}@slotbook`, `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`,
    `SUMMARY:${clean(title)}`, `LOCATION:${clean(place)}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'slotbook.ics';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
