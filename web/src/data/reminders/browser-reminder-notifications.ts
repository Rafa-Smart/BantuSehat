import { readPatientReminders } from './local-reminder-store';

const SENT_KEY = 'healty_browser_reminder_notifications_v1';

function getSentKeys(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(SENT_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

export function notifyDueBrowserReminders(now = new Date()): void {
  if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') return;
  const sent = new Set(getSentKeys());
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const currentMinute = now.getHours() * 60 + now.getMinutes();
  const reminders = readPatientReminders();
  let changed = false;

  for (const reminder of reminders) {
    if (!reminder.enabled || reminder.startDate > today || (reminder.endDate && reminder.endDate < today)) continue;
    for (const time of reminder.times) {
      const [hour, minute] = time.split(':').map(Number);
      if (hour === undefined || minute === undefined || !Number.isInteger(hour) || !Number.isInteger(minute)) continue;
      const scheduledMinute = hour * 60 + minute;
      const key = `${reminder.id}:${today}:${time}`;
      if (currentMinute < scheduledMinute || currentMinute - scheduledMinute > 1 || sent.has(key)) continue;
      try {
        new Notification(reminder.title, {
          body: reminder.instructions || (reminder.type === 'medication' ? 'Waktunya mengikuti jadwal obat Anda.' : 'Waktunya melakukan perawatan luka.'),
          tag: key,
        });
        sent.add(key);
        changed = true;
      } catch {
        // Browser/OS can reject notifications even after permission was granted.
      }
    }
  }

  if (changed) {
    try {
      localStorage.setItem(SENT_KEY, JSON.stringify([...sent].slice(-300)));
    } catch {
      // Notifications still work for the active page if storage is unavailable.
    }
  }
}
