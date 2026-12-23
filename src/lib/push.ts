import { supabase } from './supabase';

// Returns a message to show the user
export async function enableReminders(): Promise<string> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return 'Reminders are not supported here. Use Add to calendar instead.';
  }
  const key = import.meta.env.VITE_VAPID_PUBLIC_KEY;
  if (!key) return 'Reminders are not set up yet.';
  if ((await Notification.requestPermission()) !== 'granted') {
    return 'Notifications are blocked. Allow them in the browser settings.';
  }
  const worker = await navigator.serviceWorker.getRegistration();
  if (!worker?.active) return 'Reminders work in the deployed or installed app. Reload and try again.';
  try {
    const sub = (await worker.pushManager.getSubscription()) ??
      (await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
    const { error } = await supabase.rpc('save_push', { sub: sub.toJSON() });
    return error ? 'Could not turn on reminders. Sign in and try again.' : 'Reminders are on.';
  } catch {
    return 'Could not turn on reminders on this device.';
  }
}