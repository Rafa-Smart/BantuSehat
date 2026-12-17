import { localDateISO, type PatientAdherenceLog, type PatientReminder } from '@/domain/entities/reminder';
import { readAdherenceLogs, writeAdherenceLogs } from './local-reminder-store';
import { syncRemindersWithCloud, updateCloudDoseState } from './reminder-cloud-sync';

/**
 * Tandai satu dosis hari ini sebagai sudah diminum (obat) atau dirawat (luka).
 * Obat dikonfirmasi ke server agar Telegram dan mobile ikut berhenti mengingatkan.
 */
export async function markDoseTaken(
  reminder: Pick<PatientReminder, 'id' | 'title' | 'type'>,
  scheduledTime: string,
): Promise<void> {
  const date = localDateISO();
  if (reminder.type === 'medication') {
    await syncRemindersWithCloud();
    await updateCloudDoseState(reminder.id, date, scheduledTime, 'confirm');
    window.dispatchEvent(new CustomEvent('healty:reminders-updated'));
    return;
  }
  const now = new Date();
  const log: PatientAdherenceLog = {
    id: crypto.randomUUID(),
    reminderId: reminder.id,
    reminderTitle: reminder.title,
    actionDateIso: date,
    actionTime: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
    scheduledTime,
    status: 'taken',
  };
  writeAdherenceLogs([log, ...readAdherenceLogs()]);
  window.dispatchEvent(new CustomEvent('healty:reminders-updated'));
}
