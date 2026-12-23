import { useState } from 'react';
import { enableReminders } from '../lib/push';

export default function ReminderButton() {
  const [message, setMessage] = useState('');
  return (
    <>
      <button type="button" onClick={async () => setMessage(await enableReminders())}>
        Turn on reminders
      </button>
      <p role="status">{message}</p>
    </>
  );
}