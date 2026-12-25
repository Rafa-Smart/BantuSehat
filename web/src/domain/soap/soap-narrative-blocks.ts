/** Memecah teks narasi SOAP menjadi kelompok dan butir agar bisa ditampilkan terstruktur. Paritas `soap_narrative_blocks.dart`. */
export interface NarrativeItem {
  readonly text: string;
  readonly meaning?: string;
  readonly step?: string;
}

export interface NarrativeGroup {
  readonly heading?: string;
  readonly items: readonly NarrativeItem[];
}

const MEANING = /^\s*Artinya:\s*(.*)$/;
const STEP = /^\s*Langkah:\s*(.*)$/;
const BULLET = /^-\s+(.*)$/;
const HEADING = /^[^-\s][^:]*:$/;

interface Draft { text: string; meaning?: string; step?: string }
interface GroupDraft { heading?: string; items: Draft[] }

function freeze(d: Draft): NarrativeItem {
  return { text: d.text, ...(d.meaning ? { meaning: d.meaning } : {}), ...(d.step ? { step: d.step } : {}) };
}

export function parseNarrativeBlocks(raw: string): NarrativeGroup[] {
  const groups: GroupDraft[] = [];
  let current: GroupDraft = { items: [] };
  groups.push(current);
  let last: Draft | null = null;

  for (const line of raw.split('\n')) {
    if (!line.trim()) continue;
    const meaning = MEANING.exec(line);
    const step = STEP.exec(line);
    const bullet = BULLET.exec(line.trim());
    if (meaning && last) last.meaning = (meaning[1] ?? "").trim();
    else if (step && last) last.step = (step[1] ?? "").trim();
    else if (!bullet && HEADING.test(line.trim())) {
      current = { heading: line.trim().slice(0, -1), items: [] };
      groups.push(current);
      last = null;
    } else {
      last = { text: (bullet ? (bullet[1] ?? "") : line).trim() };
      current.items.push(last);
    }
  }
  return groups
    .filter((g) => g.items.length > 0)
    .map((g) => ({ ...(g.heading ? { heading: g.heading } : {}), items: g.items.map(freeze) }));
}
