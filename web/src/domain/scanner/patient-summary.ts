/** Ringkasan hasil scan dalam bahasa awam dari backend `patient_summary` (jawaban AI atau aturan sistem). */
export type PatientSummaryLevel = 'tenang' | 'perhatian' | 'segera';

export interface PatientSummaryPoint {
  title: string;
  text: string;
}

export interface PatientScanSummary {
  headline: string;
  level: PatientSummaryLevel;
  summary: string;
  points: PatientSummaryPoint[];
  actions: string[];
  warningSigns: string[];
  source: 'ai' | 'sistem';
}

const LEVELS: readonly PatientSummaryLevel[] = ['tenang', 'perhatian', 'segera'];

function strings(raw: unknown, max: number): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, max).filter((v): v is string => typeof v === 'string' && v.trim() !== '');
}

function points(raw: unknown): PatientSummaryPoint[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 12).flatMap((item): PatientSummaryPoint[] => {
    if (typeof item !== 'object' || item === null) return [];
    const row = item as Record<string, unknown>;
    if (typeof row.text !== 'string' || !row.text.trim()) return [];
    return [{ title: typeof row.title === 'string' ? row.title : '', text: row.text }];
  });
}

export function parsePatientSummary(raw: unknown): PatientScanSummary | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const row = raw as Record<string, unknown>;
  const level = LEVELS.find((l) => l === row.level);
  if (!level || typeof row.headline !== 'string' || typeof row.summary !== 'string') return undefined;
  if (!row.headline.trim() || !row.summary.trim()) return undefined;
  return {
    headline: row.headline,
    level,
    summary: row.summary,
    points: points(row.points),
    actions: strings(row.actions, 6),
    warningSigns: strings(row.warning_signs, 6),
    source: row.source === 'ai' ? 'ai' : 'sistem',
  };
}
