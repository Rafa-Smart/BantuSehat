import type { PatientReminder } from './reminder';

/** Isi berkas iCalendar (.ics) untuk semua pengingat aktif; `now` dipanggil per peristiwa untuk DTSTAMP. */
export function buildReminderCalendar(reminders: PatientReminder[], now: () => Date = () => new Date()): string {
  const escape = (value: string) => value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  const events = reminders.filter((r) => r.enabled).flatMap((reminder) => reminder.times.map((time) => {
    const [year, month, day] = reminder.startDate.split('-').map(Number);
    const [hour, minute] = time.split(':').map(Number);
    const start = new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1, hour ?? 8, minute ?? 0);
    const end = new Date(start.getTime() + 15 * 60_000);
    const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
    return `BEGIN:VEVENT\r\nUID:${reminder.id}-${time}@healty\r\nDTSTAMP:${stamp(now())}\r\nDTSTART:${stamp(start)}\r\nDTEND:${stamp(end)}\r\nRRULE:FREQ=DAILY${reminder.endDate ? `;UNTIL=${reminder.endDate.replace(/-/g, '')}T235959Z` : ''}\r\nSUMMARY:${escape(reminder.title)}\r\nDESCRIPTION:${escape(reminder.instructions || 'Pengingat dari BantuSehat')}\r\nEND:VEVENT`;
  }));
  return `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//BantuSehat//Reminders//ID\r\n${events.join('\r\n')}\r\nEND:VCALENDAR\r\n`;
}
