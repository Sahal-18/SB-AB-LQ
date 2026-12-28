// Local notifications: nothing is stored on a server
export async function enableReminders(): Promise<string> {
  if (!('serviceWorker' in navigator) || !('Notification' in window)) {
    return 'Reminders are not supported here. Use Add to calendar instead.';
  }
  if ((await Notification.requestPermission()) !== 'granted') {
    return 'Notifications are blocked. Allow them in the browser settings.';
  }
  return 'Reminders are on while SlotBook is open.';
}

export async function notify(title: string, body: string, tag: string): Promise<boolean> {
  if (!('Notification' in window) || Notification.permission !== 'granted') return false;
  const worker = await navigator.serviceWorker?.getRegistration();
  if (!worker?.active) return false;
  await worker.showNotification(title, { body, tag, icon: '/icon-192.png', data: { url: '/queue' } });
  return true;
}

// Fires 1 hour before the slot. Returns a function that cancels it.
export function scheduleReminder(bookingId: string, startsAt: string): () => void {
  const slot = new Date(startsAt).getTime();
  const key = `reminded-${bookingId}-${startsAt}`;
  if (slot <= Date.now() || localStorage.getItem(key)) return () => {};

  const timer = setTimeout(async () => {
    const time = new Date(slot).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (await notify('Upcoming booking', `Your slot is at ${time}.`, key)) localStorage.setItem(key, '1');
  }, Math.max(slot - 60 * 60 * 1000 - Date.now(), 0));

  return () => clearTimeout(timer);
}