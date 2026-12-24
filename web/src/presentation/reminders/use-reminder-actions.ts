import {
  localDateISO,
  type PatientAdherenceLog,
  type PatientReminder,
} from '@/domain/entities/reminder';
import {
  readAdherenceLogs,
  syncRemindersWithCloud,
  updateCloudDoseState,
  writeAdherenceLogs,
} from '@/composition/reminders';

interface ReminderActionsInput {
  reminders: PatientReminder[];
  saveRemindersToStorage: (updated: PatientReminder[]) => void;
  saveLogsToStorage: (updated: PatientAdherenceLog[]) => void;
  setAdherenceLogs: (logs: PatientAdherenceLog[]) => void;
  showToast: (message: string) => void;
}

export function useReminderActions({
  reminders,
  saveRemindersToStorage,
  saveLogsToStorage,
  setAdherenceLogs,
  showToast,
}: ReminderActionsInput) {
  const handleToggleReminder = (id: string) => {
    const updated = reminders.map((r) =>
      r.id === id ? { ...r, enabled: !r.enabled, deletedAtIso: undefined } : r,
    );
    saveRemindersToStorage(updated);
  };

  const handleDeleteReminder = (id: string) => {
    const updated = reminders.map((r) => r.id === id ? { ...r, enabled: false, deletedAtIso: new Date().toISOString() } : r);
    saveRemindersToStorage(updated);
    showToast('Pengingat telah dihapus.');
  };

  const handleMarkTaken = async (reminder: PatientReminder, scheduledTime: string) => {
    const now = new Date();
    const actionDateIso = localDateISO(now);
    const existing = readAdherenceLogs();
    if (existing.some((log) => log.reminderId === reminder.id && log.actionDateIso === actionDateIso && log.scheduledTime === scheduledTime && log.status === 'taken')) {
      showToast('Dosis pada jadwal ini sudah dicatat hari ini.');
      return;
    }
    const actionTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    if (reminder.type === 'medication') {
      try {
        await syncRemindersWithCloud();
        await updateCloudDoseState(reminder.id, actionDateIso, scheduledTime, 'confirm');
        setAdherenceLogs(readAdherenceLogs());
        showToast('Dosis berhasil dicatat. Pengingat lanjutan berhenti.');
      } catch (error) {
        showToast(error instanceof Error ? error.message : 'Dosis gagal dicatat.');
      }
      return;
    }

    const newLog: PatientAdherenceLog = {
      id: crypto.randomUUID(),
      reminderId: reminder.id,
      reminderTitle: reminder.title,
      actionDateIso,
      actionTime,
      scheduledTime,
      status: 'taken',
    };

    const updated = [newLog, ...existing];
    saveLogsToStorage(updated);
    void syncRemindersWithCloud();
    showToast(`Berhasil dicatat: "${reminder.title}" selesai dijalankan!`);
  };

  /** "Lewati": mencatat jadwal dilewati (disinkron sebagai `skipped`, sama seperti Flutter). */
  const handleMarkSkipped = (reminder: PatientReminder, scheduledTime: string) => {
    const now = new Date();
    const actionDateIso = localDateISO(now);
    const existing = readAdherenceLogs().filter((log) =>
      !(log.reminderId === reminder.id && log.actionDateIso === actionDateIso && log.scheduledTime === scheduledTime),
    );
    const skipped: PatientAdherenceLog = {
      id: crypto.randomUUID(),
      reminderId: reminder.id,
      reminderTitle: reminder.title,
      actionDateIso,
      actionTime: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
      scheduledTime,
      status: 'missed',
    };
    saveLogsToStorage([skipped, ...existing]);
    void syncRemindersWithCloud();
    showToast(`Ditandai dilewati: ${reminder.title} pukul ${scheduledTime}.`);
  };

  const handleCorrectDose = async (reminder: PatientReminder, scheduledTime: string) => {
    try {
      if (reminder.type === 'medication') {
        await updateCloudDoseState(reminder.id, localDateISO(), scheduledTime, 'correct');
      } else {
        writeAdherenceLogs(readAdherenceLogs().filter((log) =>
          !(log.reminderId === reminder.id && log.actionDateIso === localDateISO() && log.scheduledTime === scheduledTime),
        ));
      }
      setAdherenceLogs(readAdherenceLogs());
      showToast('Catatan dosis dikoreksi. Jadwal kembali belum dikonfirmasi.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Koreksi dosis gagal disimpan.');
    }
  };

  return { handleToggleReminder, handleDeleteReminder, handleMarkTaken, handleMarkSkipped, handleCorrectDose };
}
