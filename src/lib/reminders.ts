export async function notify(title: string, body: string, tag: string): Promise<boolean> {
  if (!('Notification' in window) || Notification.permission !== 'granted') return false
  const worker = await navigator.serviceWorker?.getRegistration()
  if (!worker?.active) return false
  await worker.showNotification(title, { body, tag, icon: '/icon-192.png', data: { url: '/queue' } })
  return true
}

export function scheduleReminder(bookingId: string, startsAt: string, delayMin = 0): () => void {
  const expected = new Date(startsAt).getTime() + delayMin * 60000
  const key = `reminded-${bookingId}-${startsAt}`
  if (expected <= Date.now() || localStorage.getItem(key)) return () => {}

  const clock = (t: number) => new Date(t)
    .toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' })
  const body = delayMin > 0
    ? `Your ${clock(new Date(startsAt).getTime())} slot is delayed ${delayMin} min. Expected at ${clock(expected)}.`
    : `Your slot is at ${clock(expected)}.`

  const timer = setTimeout(async () => {
    if (await notify('Upcoming booking', body, key)) localStorage.setItem(key, '1')
  }, Math.max(expected - 60 * 60 * 1000 - Date.now(), 0))

  return () => clearTimeout(timer)
}