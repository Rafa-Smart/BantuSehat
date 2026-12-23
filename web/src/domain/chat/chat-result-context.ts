/**
 * Hasil wawancara, deteksi dini, atau pemindaian yang dibuka lewat tombol "konsultasi ke Chat AI".
 * Klien hanya membawa ID; backend memuat seluruh isi hasil milik pasien sebagai konteks AI.
 */
export interface ChatResultSources {
  readonly screeningRecordId?: string;
  readonly measurementRecordIds?: readonly string[];
  readonly labRecordIds?: readonly string[];
  readonly skinRecordIds?: readonly string[];
  readonly woundRecordIds?: readonly string[];
}

export interface ChatResultContext {
  /** Label chip di chat, mis. "Hasil Skrining Diabetes". */
  readonly title: string;
  readonly sources: ChatResultSources;
}

const MAX_IDS = 10;

function cleanIds(ids: readonly unknown[] | undefined): string[] {
  if (!Array.isArray(ids)) return [];
  const out = ids
    .filter((id): id is string => typeof id === 'string')
    .map((id) => id.trim())
    .filter((id) => id.length > 0 && id.length <= 64);
  return [...new Set(out)].slice(0, MAX_IDS);
}

/** Buang ID kosong/terlalu panjang dan duplikat; null bila tidak ada satu pun sumber. */
export function normalizeChatResultSources(sources: ChatResultSources | undefined | null): ChatResultSources | null {
  if (!sources) return null;
  const screening = typeof sources.screeningRecordId === 'string' ? sources.screeningRecordId.trim() : '';
  const normalized: ChatResultSources = {
    ...(screening && screening.length <= 64 ? { screeningRecordId: screening } : {}),
    measurementRecordIds: cleanIds(sources.measurementRecordIds),
    labRecordIds: cleanIds(sources.labRecordIds),
    skinRecordIds: cleanIds(sources.skinRecordIds),
    woundRecordIds: cleanIds(sources.woundRecordIds),
  };
  const hasAny = Boolean(normalized.screeningRecordId) ||
    [normalized.measurementRecordIds, normalized.labRecordIds, normalized.skinRecordIds, normalized.woundRecordIds]
      .some((ids) => (ids?.length ?? 0) > 0);
  return hasAny ? normalized : null;
}
