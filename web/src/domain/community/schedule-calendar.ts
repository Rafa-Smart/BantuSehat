import type { DoctorSlot, SlotKind } from '@/domain/entities/community';

export const SLOT_KIND_LABELS: Record<SlotKind, string> = {
  video: 'Video call',
  in_person: 'Tatap muka',
};

export const SLOT_DURATIONS = [15, 20, 30, 45] as const;
export const MAX_SLOTS_PER_REQUEST = 60;
export const WEEKDAY_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;
const MONTH_SHORT_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'] as const;

export function slotKindLabel(kind?: SlotKind): string {
  return SLOT_KIND_LABELS[kind ?? 'video'];
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function toDayKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Hari dalam minggu dari kunci hari lokal; 0 = Minggu. */
export function weekdayOfDay(dayKey: string): number {
  const [y = 0, m = 1, d = 1] = dayKey.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

export interface CalendarCell {
  key: string;
  day: number;
  inMonth: boolean;
}

/** Grid bulan 6 baris x 7 kolom, minggu dimulai hari Minggu. */
export function buildMonthGrid(year: number, month: number): CalendarCell[] {
  const first = new Date(year, month, 1);
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(year, month, 1 - first.getDay() + index);
    return { key: toDayKey(date), day: date.getDate(), inMonth: date.getMonth() === month };
  });
}

export function groupByDay<T>(items: T[], startsAt: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = toDayKey(new Date(startsAt(item)));
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  for (const list of groups.values()) {
    list.sort((a, b) => startsAt(a).localeCompare(startsAt(b)));
  }
  return groups;
}

export interface RecurrenceInput {
  fromDay: string;
  toDay: string;
  weekdays: number[];
  startTime: string;
  endTime: string;
  durationMinutes: number;
}

function parseLocal(day: string, time: string): Date {
  const [y = 0, m = 1, d = 1] = day.split('-').map(Number);
  const [hh = 0, mm = 0] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0);
}

/**
 * Menyusun waktu mulai tiap slot: pada setiap hari terpilih, slot berurutan dari
 * jam mulai hingga jam selesai tanpa celah. Dipangkas di batas permintaan server.
 */
export function expandSlotStarts(input: RecurrenceInput): Date[] {
  const step = input.durationMinutes * 60_000;
  const starts: Date[] = [];
  const last = parseLocal(input.toDay, '00:00');
  for (let day = parseLocal(input.fromDay, '00:00'); day <= last; day.setDate(day.getDate() + 1)) {
    if (!input.weekdays.includes(day.getDay())) continue;
    const key = toDayKey(day);
    const windowEnd = parseLocal(key, input.endTime).getTime();
    for (let t = parseLocal(key, input.startTime).getTime(); t + step <= windowEnd; t += step) {
      starts.push(new Date(t));
      if (starts.length >= MAX_SLOTS_PER_REQUEST) return starts;
    }
  }
  return starts;
}

export type CalendarTone = 'open' | 'pending' | 'confirmed';
export interface CalendarMark {
  count: number;
  tone: CalendarTone;
}

const TONE_PRIORITY: CalendarTone[] = ['pending', 'confirmed', 'open'];

function slotTone(slot: DoctorSlot): CalendarTone {
  if (slot.booking_status === 'requested') return 'pending';
  return slot.booking_status === 'confirmed' ? 'confirmed' : 'open';
}

/** Penanda per hari; nada paling mendesak (menunggu konfirmasi) menang. */
export function buildSlotMarks(slots: DoctorSlot[]): Record<string, CalendarMark> {
  const marks: Record<string, CalendarMark> = {};
  for (const [day, list] of groupByDay(slots, (slot) => slot.starts_at)) {
    const tones = list.map(slotTone);
    marks[day] = { count: list.length, tone: TONE_PRIORITY.find((t) => tones.includes(t)) ?? 'open' };
  }
  return marks;
}

export const CALENDAR_TONE_LABELS: Record<CalendarTone, string> = {
  open: 'Tersedia',
  pending: 'Menunggu konfirmasi',
  confirmed: 'Terkonfirmasi',
};

/** Judul detail hari, mis. "Senin, 14 Desember 2026". */
export function formatDayHeading(dayKey: string): string {
  const [y = 0, m = 1, d = 1] = dayKey.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export type CalendarMode = 'patient' | 'doctor';

/** Hari lampau selalu terkunci; pasien hanya boleh memilih hari yang punya slot terbuka. */
export function isDayDisabled(
  dayKey: string,
  todayKey: string,
  marks: Record<string, CalendarMark>,
  mode: CalendarMode,
): boolean {
  if (dayKey < todayKey) return true;
  return mode === 'patient' && !marks[dayKey];
}

/** Slot terbuka (belum dipesan) yang belum lewat, terurut waktu, maksimal [limit]. */
export function nextAvailableSlots(slots: DoctorSlot[], now: Date, limit: number): DoctorSlot[] {
  return slots
    .filter((slot) => !slot.booking_status && new Date(slot.starts_at) > now)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    .slice(0, limit);
}

export type DayPeriod = 'pagi' | 'siang' | 'malam';
export const DAY_PERIODS: readonly DayPeriod[] = ['pagi', 'siang', 'malam'];
export const DAY_PERIOD_LABELS: Record<DayPeriod, string> = {
  pagi: 'Pagi',
  siang: 'Siang',
  malam: 'Malam',
};

function periodOf(hour: number): DayPeriod {
  if (hour < 12) return 'pagi';
  return hour < 17 ? 'siang' : 'malam';
}

/** Kelompok pagi (<12), siang (12-16), dan malam (>=17) menurut jam mulai lokal. */
export function groupSlotsByPeriod(slots: DoctorSlot[]): Record<DayPeriod, DoctorSlot[]> {
  const groups: Record<DayPeriod, DoctorSlot[]> = { pagi: [], siang: [], malam: [] };
  for (const slot of slots) {
    groups[periodOf(new Date(slot.starts_at).getHours())].push(slot);
  }
  return groups;
}

/** Jam "HH:MM" lokal, selalu dengan titik dua. */
export function formatClock(iso: string): string {
  const date = new Date(iso);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Label slot terdekat: "Hari ini 14:00", "Besok 09:00", atau "Sen, 21 Des 14:05". */
export function formatNextSlot(iso: string, now: Date): string {
  const date = new Date(iso);
  const dayKey = toDayKey(date);
  const clock = formatClock(iso);
  if (dayKey === toDayKey(now)) return `Hari ini ${clock}`;
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (dayKey === toDayKey(tomorrow)) return `Besok ${clock}`;
  return `${WEEKDAY_LABELS[date.getDay()]}, ${date.getDate()} ${MONTH_SHORT_LABELS[date.getMonth()]} ${clock}`;
}

/** Lama slot dalam menit, dibulatkan. */
export function slotDurationMinutes(slot: Pick<DoctorSlot, 'starts_at' | 'ends_at'>): number {
  return Math.round((new Date(slot.ends_at).getTime() - new Date(slot.starts_at).getTime()) / 60_000);
}

/** Gabungan tanggal "YYYY-MM-DD" dan jam lokal "HH:MM" menjadi satu Date. */
export function combineDayAndTime(dayKey: string, time: string): Date {
  const [y = 0, m = 1, d = 1] = dayKey.split('-').map(Number);
  const [hour = 0, minute = 0] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hour, minute);
}
