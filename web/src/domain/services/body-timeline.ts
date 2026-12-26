/** Linimasa Tubuh: gabungan catatan tubuh per hari dengan status harian berbasis aturan (tanpa AI). */
export type DayStatus = 'baik' | 'perhatian' | 'segera';

export const BODY_TIMELINE_INSTRUMENTS = [
  'blood_pressure_log',
  'glucose_log',
  'anthropometry',
  'body_temperature',
  'spo2_log',
  'sleep_log',
  'heart_rate_ppg',
] as const;

export interface TimelineRecord {
  readonly id: string;
  readonly instrument_id: string;
  readonly measured_at: string;
  readonly interpretation?: { readonly result: string; readonly meaning: string; readonly level: string };
}

export interface TimelineEntry {
  readonly id: string;
  readonly instrument: string;
  readonly time: string;
  readonly headline: string;
  readonly meaning: string;
  readonly status: DayStatus;
}

export interface TimelineDay {
  readonly date: string;
  readonly status: DayStatus;
  readonly summary: string;
  readonly entries: readonly TimelineEntry[];
}

export const DAY_STATUS_LABEL: Record<DayStatus, string> = {
  baik: 'Baik',
  perhatian: 'Perlu perhatian',
  segera: 'Segera periksa',
};

const RANK: Record<DayStatus, number> = { baik: 0, perhatian: 1, segera: 2 };

function entryStatus(level: string | undefined): DayStatus {
  if (level === 'segera') return 'segera';
  if (level === 'perhatian') return 'perhatian';
  return 'baik';
}

function localDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function localTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function summarize(status: DayStatus, entries: readonly TimelineEntry[]): string {
  const flagged = entries.filter((e) => e.status !== 'baik');
  if (status === 'baik') return `Semua ${entries.length} catatan hari ini dalam batas baik.`;
  const names = flagged.map((e) => e.headline).slice(0, 2).join('; ');
  return status === 'segera'
    ? `Ada catatan yang perlu segera diperiksakan: ${names}.`
    : `${flagged.length} dari ${entries.length} catatan perlu diperhatikan: ${names}.`;
}

/** Mengelompokkan catatan per hari (terbaru dulu); status hari = status terburuk di hari itu. */
export function buildBodyTimeline(records: readonly TimelineRecord[]): TimelineDay[] {
  const byDay = new Map<string, TimelineEntry[]>();
  for (const r of records) {
    const entry: TimelineEntry = {
      id: r.id,
      instrument: r.instrument_id,
      time: localTime(r.measured_at),
      headline: r.interpretation?.result ?? r.instrument_id,
      meaning: r.interpretation?.meaning ?? '',
      status: entryStatus(r.interpretation?.level),
    };
    const key = localDate(r.measured_at);
    byDay.set(key, [...(byDay.get(key) ?? []), entry]);
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([date, list]) => {
      const entries = [...list].sort((a, b) => (a.time < b.time ? 1 : -1));
      const status = entries.reduce<DayStatus>((w, e) => (RANK[e.status] > RANK[w] ? e.status : w), 'baik');
      return { date, status, summary: summarize(status, entries), entries };
    });
}
