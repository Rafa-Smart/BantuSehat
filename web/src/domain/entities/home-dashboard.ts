/**
 * Entity definitions for Home Dashboard & Medication/Wound Reminders.
 * 1:1 parity with mobile adherence analytics & home screen summary.
 */

export type ReminderType = 'medicine' | 'wound_care';

export interface ReminderItem {
  id: string;
  title: string;
  dosage: string;
  timeOfDay: string; // HH:mm format, e.g. "08:00"
  daysOfWeek: number[]; // 0=Sunday, 1=Monday, ..., 6=Saturday
  enabled: boolean;
  type: ReminderType;
}

export type AdherenceStatus = 'taken' | 'missed' | 'pending' | 'none';

export interface AdherenceLogItem {
  id: string;
  reminderId: string;
  scheduledAt: string; // ISO 8601
  takenAt: string | null; // ISO 8601
  status: AdherenceStatus;
}

export interface NextReminder {
  id: string;
  medicineName: string;
  dosage: string;
  scheduleTime: string; // HH:mm
  type: ReminderType;
  scheduledDateTimeIso: string;
}

export interface AdherenceDay {
  dateIso: string; // YYYY-MM-DD
  dayLabel: string; // 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'
  status: AdherenceStatus;
}

export interface AdherenceStreak {
  currentStreakDays: number;
  longestStreakDays: number;
  totalTaken: number;
  totalScheduled: number;
  adherencePercentage: number;
  last7Days: AdherenceDay[];
}

export interface DashboardSummary {
  greeting: string;
  nextReminder: NextReminder | null;
  activeRemindersCount: number;
  streak: AdherenceStreak;
  lastSoapRecordDate: string | null;
}

const INDONESIAN_DAY_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

/**
 * Calculates adherence streak for the past 7 days and current unbroken streak.
 */
export function calculateAdherenceStreak(
  logs: AdherenceLogItem[],
  referenceDate: Date = new Date(),
): AdherenceStreak {
  const last7Days: AdherenceDay[] = [];
  const logByDate = new Map<string, AdherenceStatus>();

  for (const log of logs) {
    const dateStr = log.scheduledAt.slice(0, 10);
    // If multiple logs on the same date, 'taken' takes precedence
    const existing = logByDate.get(dateStr);
    if (!existing || log.status === 'taken') {
      logByDate.set(dateStr, log.status);
    }
  }

  let totalTaken = 0;
  let totalScheduled = 0;

  // Build 7 days backwards (ending today)
  for (let i = 6; i >= 0; i--) {
    const d = new Date(referenceDate);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().slice(0, 10);
    const dayOfWeek = d.getDay();
    const dayLabel = INDONESIAN_DAY_LABELS[dayOfWeek] ?? 'Hari';
    const status = logByDate.get(dateStr) ?? 'none';

    if (status === 'taken') totalTaken++;
    if (status === 'taken' || status === 'missed') totalScheduled++;

    last7Days.push({
      dateIso: dateStr,
      dayLabel,
      status,
    });
  }

  // Calculate unbroken consecutive days with 'taken' from today backward
  let currentStreak = 0;
  for (let i = 0; i < 90; i++) {
    const d = new Date(referenceDate);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().slice(0, 10);
    const status = logByDate.get(dateStr);
    if (status === 'taken') {
      currentStreak++;
    } else if (i === 0 && (!status || status === 'pending')) {
      // If today is not finished yet, don't break streak from yesterday
      continue;
    } else {
      break;
    }
  }

  const takenDates = [...logByDate.entries()]
    .filter(([, status]) => status === 'taken')
    .map(([date]) => date)
    .sort();
  let longestStreakDays = 0;
  let run = 0;
  let previousDay: number | null = null;
  for (const date of takenDates) {
    const day = Date.parse(`${date}T00:00:00Z`);
    run = previousDay !== null && day - previousDay === 86_400_000 ? run + 1 : 1;
    longestStreakDays = Math.max(longestStreakDays, run);
    previousDay = day;
  }

  const percentage = totalScheduled > 0 ? Math.round((totalTaken / totalScheduled) * 100) : 0;

  return {
    currentStreakDays: currentStreak,
    longestStreakDays,
    totalTaken,
    totalScheduled,
    adherencePercentage: percentage,
    last7Days,
  };
}

/**
 * Computes the next upcoming reminder occurrence.
 */
export function computeNextReminder(
  reminders: ReminderItem[],
  now: Date = new Date(),
): NextReminder | null {
  const enabled = reminders.filter((r) => r.enabled);
  if (enabled.length === 0) return null;

  const currentHours = now.getHours();
  const currentMinutes = now.getMinutes();
  const currentTotalMinutes = currentHours * 60 + currentMinutes;

  let bestReminder: ReminderItem | null = null;
  let minMinutesUntil = Number.POSITIVE_INFINITY;

  for (const reminder of enabled) {
    const [hhStr, mmStr] = reminder.timeOfDay.split(':');
    const hh = parseInt(hhStr ?? '0', 10);
    const mm = parseInt(mmStr ?? '0', 10);
    const reminderMinutes = hh * 60 + mm;

    let diff = reminderMinutes - currentTotalMinutes;
    if (diff < 0) {
      diff += 24 * 60; // Next day
    }

    if (diff < minMinutesUntil) {
      minMinutesUntil = diff;
      bestReminder = reminder;
    }
  }

  if (!bestReminder) return null;

  const scheduledDate = new Date(now.getTime() + minMinutesUntil * 60 * 1000);

  return {
    id: bestReminder.id,
    medicineName: bestReminder.title,
    dosage: bestReminder.dosage,
    scheduleTime: bestReminder.timeOfDay,
    type: bestReminder.type,
    scheduledDateTimeIso: scheduledDate.toISOString(),
  };
}

export function generateGreeting(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour >= 4 && hour < 11) return 'Selamat pagi';
  if (hour >= 11 && hour < 15) return 'Selamat siang';
  if (hour >= 15 && hour < 18) return 'Selamat sore';
  return 'Selamat malam';
}
