import { localDateISO, type PatientAdherenceLog, type PatientReminder } from '@/domain/entities/reminder';
import { readAdherenceLogs, writeAdherenceLogs } from './local-reminder-store';
import { reportReminderServerIssue, syncRemindersWithCloud, updateCloudDoseState } from './reminder-cloud-sync';

function takenLog(reminder: Pick<PatientReminder, 'id' | 'title'>, date: string, scheduledTime: string): PatientAdherenceLog {
  const now = new Date();
  return {
    id: crypto.randomUUID(),
    reminderId: reminder.id,
    reminderTitle: reminder.title,
    actionDateIso: date,
    actionTime: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
    scheduledTime,
    status: 'taken',
  };
}

function notifyUpdated(): void {
  window.dispatchEvent(new CustomEvent('healty:reminders-updated'));
}

/** Konfirmasi ke server di latar belakang; bila gagal, centang lokal dibatalkan dan kegagalan dilaporkan. */
async function confirmInBackground(
  reminder: Pick<PatientReminder, 'id'>, date: string, scheduledTime: string, optimisticId: string,
): Promise<void> {
  try {
    await syncRemindersWithCloud();
    await updateCloudDoseState(reminder.id, date, scheduledTime, 'confirm');
  } catch (error) {
    writeAdherenceLogs(readAdherenceLogs().filter((log) => log.id !== optimisticId));
    reportReminderServerIssue(error instanceof Error ? error.message : 'Status dosis gagal disimpan.');
    notifyUpdated();
  }
}

/**
 * Tandai satu dosis hari ini sebagai sudah diminum (obat) atau dirawat (luka).
 * Centang tampil seketika dari penyimpanan lokal; obat dikonfirmasi ke server di latar belakang
 * agar Telegram dan mobile ikut berhenti mengingatkan (dibatalkan otomatis bila server menolak).
 */
export async function markDoseTaken(
  reminder: Pick<PatientReminder, 'id' | 'title' | 'type'>,
  scheduledTime: string,
): Promise<void> {
  const date = localDateISO();
  const log = takenLog(reminder, date, scheduledTime);
  writeAdherenceLogs([log, ...readAdherenceLogs()]);
  notifyUpdated();
  if (reminder.type === 'medication') void confirmInBackground(reminder, date, scheduledTime, log.id);
}
