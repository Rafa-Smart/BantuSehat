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
}

export type AdherenceActionType = 'taken' | 'missed';

export interface PatientAdherenceLog {
  id: string;
  reminderId: string;
  reminderTitle: string;
  actionDateIso: string; // YYYY-MM-DD
  actionTime: string; // HH:mm
  status: AdherenceActionType;
}

export const STORAGE_KEY_REMINDERS = 'healty_reminders_v1';
export const STORAGE_KEY_ADHERENCE_LOGS = 'healty_adherence_logs_v1';

export const INITIAL_DEMO_REMINDERS: PatientReminder[] = [
  {
    id: 'rem-demo-01',
    title: 'Paracetamol 500mg',
    type: 'medication',
    times: ['08:00', '14:00', '20:00'],
    startDate: new Date().toISOString().slice(0, 10),
    instructions: 'Diminum setelah makan bila demam atau nyeri sendi.',
    enabled: true,
    createdAtIso: new Date().toISOString(),
  },
  {
    id: 'rem-demo-02',
    title: 'Perawatan Luka Lecet (Antiseptik & Kassa)',
    type: 'wound_care',
    times: ['07:30', '19:30'],
    startDate: new Date().toISOString().slice(0, 10),
    instructions: 'Bersihkan luka dengan NaCl 0.9%, oleskan antiseptik tipis, dan ganti kassa steril.',
    enabled: true,
    createdAtIso: new Date().toISOString(),
  },
];

export function computeAdherenceStats(logs: PatientAdherenceLog[]) {
  const totalLogs = logs.length;
  const takenCount = logs.filter((l) => l.status === 'taken').length;
  const missedCount = logs.filter((l) => l.status === 'missed').length;
  const percentage = totalLogs > 0 ? Math.round((takenCount / totalLogs) * 100) : 100;

  // Streak: count unique consecutive days with 'taken' status backwards
  const takenDates = new Set(logs.filter((l) => l.status === 'taken').map((l) => l.actionDateIso));
  let streak = 0;
  const d = new Date();
  for (let i = 0; i < 30; i++) {
    const iso = d.toISOString().slice(0, 10);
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
