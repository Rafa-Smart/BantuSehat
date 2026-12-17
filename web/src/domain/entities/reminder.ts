export type ReminderCategory = 'medication' | 'wound_care';

export interface PatientReminder {
  id: string;
  title: string;
  type: ReminderCategory;
  times: string[]; // ['08:00', '13:00', '19:00']
  startDate: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  instructions?: string;
  enabled: boolean;
  createdAtIso: string;
  updatedAtIso?: string;
  source?: 'manual' | 'triage_chat' | 'wound_scan';
  deletedAtIso?: string;
}

export type AdherenceActionType = 'taken' | 'missed';

export interface PatientAdherenceLog {
  id: string;
  reminderId: string;
  reminderTitle: string;
  actionDateIso: string; // YYYY-MM-DD
  actionTime: string; // HH:mm
  scheduledTime?: string; // slot HH:mm; older records may not have this
  status: AdherenceActionType;
}

export function todayDoseSlots(reminders: PatientReminder[], logs: PatientAdherenceLog[], now = new Date()) {
  const date = localDateISO(now);
  return reminders.filter((item) => item.enabled && !item.deletedAtIso && item.startDate <= date && (!item.endDate || item.endDate >= date))
    .flatMap((reminder) => [...new Set(reminder.times)].sort().map((time) => {
      const taken = logs.find((log) => log.reminderId === reminder.id && log.actionDateIso === date && log.scheduledTime === time && log.status === 'taken');
      const elapsed = now.getHours() * 60 + now.getMinutes() - Number(time.slice(0, 2)) * 60 - Number(time.slice(3, 5));
      return { reminder, time, taken, lateMinutes: Math.max(0, elapsed), status: taken ? 'taken' : elapsed > 120 ? 'overdue' : elapsed >= 0 ? 'due' : 'upcoming' };
    }));
}

export const STORAGE_KEY_REMINDERS = 'healty_reminders_v1';
export const STORAGE_KEY_ADHERENCE_LOGS = 'healty_adherence_logs_v1';

export function localDateISO(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function computeAdherenceStats(logs: PatientAdherenceLog[]) {
  const totalLogs = logs.length;
  const takenCount = logs.filter((l) => l.status === 'taken').length;
  const missedCount = logs.filter((l) => l.status === 'missed').length;
  const percentage = totalLogs > 0 ? Math.round((takenCount / totalLogs) * 100) : 0;

  // Streak: count unique consecutive days with 'taken' status backwards
  const takenDates = new Set(logs.filter((l) => l.status === 'taken').map((l) => l.actionDateIso));
  let streak = 0;
  const d = new Date();
  for (let i = 0; i < 30; i++) {
    const iso = localDateISO(d);
    if (takenDates.has(iso)) {
      streak += 1;
      d.setDate(d.getDate() - 1);
    } else {
      break;
    }
  }

  return {
    totalLogs,
    takenCount,
    missedCount,
    percentage,
    streak,
  };
}
