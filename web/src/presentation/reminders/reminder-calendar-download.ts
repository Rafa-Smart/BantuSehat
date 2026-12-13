import { buildReminderCalendar } from '@/domain/entities/reminder-calendar';
import type { PatientReminder } from '@/domain/entities/reminder';

/** Mengunduh jadwal pengingat aktif sebagai berkas .ics lewat tautan sementara. */
export function downloadReminderCalendar(reminders: PatientReminder[]): void {
  const blob = new Blob([buildReminderCalendar(reminders)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'healty-pengingat.ics'; anchor.click(); URL.revokeObjectURL(url);
}
