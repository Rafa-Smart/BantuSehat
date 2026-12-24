import { localDateISO, type PatientAdherenceLog, type PatientReminder } from '@/domain/entities/reminder';

/**
 * Kepatuhan minum obat berbasis dosis terjadwal (bukan jumlah catatan).
 * Port 1:1 `CalculateAdherenceAnalyticsUseCase` Flutter; dikunci kontrak `adherence_analytics`.
 */
export type AdherenceGrade = 'noData' | 'excellent' | 'good' | 'needsAttention';

export interface DailyAdherencePoint {
  readonly date: string;
  readonly dayLabel: string;
  readonly totalScheduled: number;
  readonly totalTaken: number;
  readonly totalSkipped: number;
}

export interface AdherenceAnalytics {
  readonly totalScheduled: number;
  readonly totalTaken: number;
  readonly totalSkipped: number;
  /** 0–100, satu desimal. */
  readonly adherenceRate: number;
  readonly streakDays: number;
  readonly grade: AdherenceGrade;
  readonly gradeLabel: string;
  readonly dailyPoints: readonly DailyAdherencePoint[];
}

const DAY_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const EMPTY: AdherenceAnalytics = {
  totalScheduled: 0, totalTaken: 0, totalSkipped: 0, adherenceRate: 0, streakDays: 0,
  grade: 'noData', gradeLabel: 'Belum Ada Jadwal', dailyPoints: [],
};

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function minutesOf(time: string): number {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
}

function expectedSlots(reminders: readonly PatientReminder[], day: string, now: Date): Set<string> {
  const today = localDateISO(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const slots = new Set<string>();
  for (const reminder of reminders) {
    if (day < reminder.startDate || (reminder.endDate && day > reminder.endDate)) continue;
    for (const time of reminder.times) {
      if (!TIME.test(time)) continue;
      if (day !== today || minutesOf(time) <= nowMinutes) slots.add(`${reminder.id}|${time}`);
    }
  }
  return slots;
}

/** Aksi terakhir per jadwal pada satu hari; catatan tanpa jam jadwal diabaikan. */
function latestActions(logs: readonly PatientAdherenceLog[], day: string, slots: Set<string>): Map<string, string> {
  const latest = new Map<string, { at: string; status: string }>();
  for (const log of logs) {
    if (log.actionDateIso !== day || !log.scheduledTime) continue;
    const slot = `${log.reminderId}|${log.scheduledTime}`;
    if (!slots.has(slot)) continue;
    const previous = latest.get(slot);
    if (!previous || log.actionTime > previous.at) latest.set(slot, { at: log.actionTime, status: log.status });
  }
  return new Map([...latest].map(([slot, value]) => [slot, value.status]));
}

function gradeFor(totalScheduled: number, rate: number): Pick<AdherenceAnalytics, 'grade' | 'gradeLabel'> {
  if (totalScheduled === 0) return { grade: 'noData', gradeLabel: 'Belum Ada Jadwal' };
  if (rate >= 80) return { grade: 'excellent', gradeLabel: 'Sangat Baik, Selalu Tepat Jadwal' };
  if (rate >= 60) return { grade: 'good', gradeLabel: 'Cukup Baik' };
  return { grade: 'needsAttention', gradeLabel: 'Perlu Ditingkatkan' };
}

export function computeAdherenceAnalytics(input: {
  reminders: readonly PatientReminder[];
  logs: readonly PatientAdherenceLog[];
  daysRange?: number;
  now?: Date;
}): AdherenceAnalytics {
  const { reminders, logs } = input;
  if (reminders.length === 0 && logs.length === 0) return EMPTY;
  const now = input.now ?? new Date();
  const days = input.daysRange && input.daysRange > 0 ? input.daysRange : 7;
  const active = reminders.filter((r) => r.enabled && !r.deletedAtIso);
  const start = addDays(now, -(days - 1));

  const dailyPoints: DailyAdherencePoint[] = Array.from({ length: days }, (_, offset) => {
    const date = addDays(start, offset);
    const day = localDateISO(date);
    const slots = expectedSlots(active, day, now);
    const actions = [...latestActions(logs, day, slots).values()];
    return {
      date: day,
      dayLabel: DAY_LABELS[date.getDay()] ?? '',
      totalScheduled: slots.size,
      totalTaken: actions.filter((a) => a === 'taken').length,
      totalSkipped: actions.filter((a) => a === 'missed' || a === 'skipped').length,
    };
  });

  const sum = (key: 'totalScheduled' | 'totalTaken' | 'totalSkipped') => dailyPoints.reduce((acc, p) => acc + p[key], 0);
  const totalScheduled = sum('totalScheduled');
  const totalTaken = sum('totalTaken');
  const rate = totalScheduled > 0 ? Math.min(100, Math.max(0, (totalTaken / totalScheduled) * 100)) : 0;

  // Hari runtun = semua dosis yang sudah jatuh tempo tercatat diminum; dosis nanti hari ini tidak memutus runtun.
  let streakDays = 0;
  const firstOffset = expectedSlots(active, localDateISO(now), now).size === 0 ? 1 : 0;
  for (let offset = firstOffset; offset < 90; offset += 1) {
    const day = localDateISO(addDays(now, -offset));
    const slots = expectedSlots(active, day, now);
    if (slots.size === 0) break;
    const actions = latestActions(logs, day, slots);
    if (![...slots].every((slot) => actions.get(slot) === 'taken')) break;
    streakDays += 1;
  }

  return {
    totalScheduled,
    totalTaken,
    totalSkipped: sum('totalSkipped'),
    adherenceRate: Math.round(rate * 10) / 10,
    streakDays,
    ...gradeFor(totalScheduled, rate),
    dailyPoints,
  };
}
