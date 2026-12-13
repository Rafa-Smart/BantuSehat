/** Penjelasan hasil scan dari backend `explanation`; tiap butir berlabel sumbernya. */
export type ScanExplanationSource = 'ai' | 'aturan' | 'pasien' | 'profil';

export interface ScanExplanationItem {
  text: string;
  source: ScanExplanationSource;
}

export interface ScanExplanationSection {
  id: string;
  title: string;
  items: ScanExplanationItem[];
}

export interface ScanExplanation {
  notice: string;
  sections: ScanExplanationSection[];
}

const SOURCES: readonly ScanExplanationSource[] = ['ai', 'aturan', 'pasien', 'profil'];
const MAX_SECTIONS = 10;
const MAX_ITEMS = 12;
const MAX_TEXT_CHARS = 500;

export const SCAN_EXPLANATION_SOURCE_LABELS: Readonly<Record<ScanExplanationSource, string>> = {
  ai: 'Jawaban AI',
  aturan: 'Aturan sistem',
  pasien: 'Isian Anda',
  profil: 'Profil Anda',
};

function parseItems(raw: unknown): ScanExplanationItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, MAX_ITEMS).flatMap((item): ScanExplanationItem[] => {
    if (typeof item !== 'object' || item === null) return [];
    const row = item as Record<string, unknown>;
    const source = SOURCES.find((s) => s === row.source);
    if (typeof row.text !== 'string' || !row.text.trim() || !source) return [];
    return [{ text: row.text.slice(0, MAX_TEXT_CHARS), source }];
  });
}

export function parseScanExplanation(raw: unknown): ScanExplanation | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const row = raw as Record<string, unknown>;
  if (!Array.isArray(row.sections)) return undefined;
  const sections = row.sections.slice(0, MAX_SECTIONS).flatMap((sec): ScanExplanationSection[] => {
    if (typeof sec !== 'object' || sec === null) return [];
    const s = sec as Record<string, unknown>;
    const items = parseItems(s.items);
    if (typeof s.id !== 'string' || typeof s.title !== 'string' || items.length === 0) return [];
    return [{ id: s.id, title: s.title, items }];
  });
  if (sections.length === 0) return undefined;
  return { notice: typeof row.notice === 'string' ? row.notice : '', sections };
}
