import { supabase } from './supabase';

export async function enableReminders(): Promise<string> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return 'Reminders are not supported here. Use Add to calendar instead.';
  }
  const key = import.meta.env.VITE_VAPID_PUBLIC_KEY;
  if (!key) return 'Reminders are not set up yet: the public key is missing.';
  if ((await Notification.requestPermission()) !== 'granted') {
    return 'Notifications are blocked. Allow them in the browser settings.';
  }
  const worker = await navigator.serviceWorker.getRegistration();
  if (!worker?.active) return 'Reminders work in the installed or deployed app. Reload and try again.';
  try {
    const sub = (await worker.pushManager.getSubscription()) ??
      (await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
    const { error } = await supabase.rpc('save_push', { sub: sub.toJSON() });
    return error ? `Could not save: ${error.message}` : 'Reminders are on.';
  } catch (e) {
    return `Could not turn on reminders: ${(e as Error).message}`;
  }
}

export async function notify(title: string, body: string, tag: string): Promise<boolean> {
  if (!('Notification' in window) || Notification.permission !== 'granted') return false;
  const worker = await navigator.serviceWorker?.getRegistration();
  if (!worker?.active) return false;
  await worker.showNotification(title, { body, tag, icon: '/icon-192.png', data: { url: '/queue' } });
  return true;
}

export function scheduleReminder(bookingId: string, startsAt: string, delayMin = 0): () => void {
  const expected = new Date(startsAt).getTime() + delayMin * 60000;
  const key = `reminded-${bookingId}-${startsAt}`;
  if (expected <= Date.now() || localStorage.getItem(key)) return () => {};

  const clock = (t: number) => new Date(t)
    .toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' });
  const body = delayMin > 0
    ? `Your ${clock(new Date(startsAt).getTime())} slot is delayed ${delayMin} min. Expected at ${clock(expected)}.`
    : `Your slot is at ${clock(expected)}.`;

  const timer = setTimeout(async () => {
    if (await notify('Upcoming booking', body, key)) localStorage.setItem(key, '1');
  }, Math.max(expected - 60 * 60 * 1000 - Date.now(), 0));

  return () => clearTimeout(timer);
}
