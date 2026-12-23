import type { ChatReminderDraft } from '../entities/chat';

const ISSUE_LABELS: Record<string, string> = {
  medicine_not_in_catalog: 'Nama obat tidak ditemukan di katalog BPOM. Periksa ejaannya.',
  catalog_unavailable: 'Katalog BPOM sedang tidak tersedia. Isi nama obat secara manual.',
  times: 'Jam minum belum disebutkan. Pilih jam di popup.',
  time_period: 'Jam belum jelas pagi, siang, sore, atau malam. Pilih jam di popup.',
};

/** Nama yang ditampilkan: nama generik dari katalog bila terverifikasi, selain itu tulisan pengguna. */
export function reminderDraftTitle(draft: ChatReminderDraft): string {
  return draft.verified && draft.matchedName ? draft.matchedName : draft.name;
}

export function reminderDraftTimesLabel(draft: ChatReminderDraft): string {
  return draft.times.length > 0 ? draft.times.join(', ') : 'belum dipilih';
}

/** Keterangan yang ditampilkan kepada pengguna; kode yang tidak dikenal tidak pernah ditampilkan mentah. */
export function describeReminderDraftIssues(draft: ChatReminderDraft): string[] {
  return draft.missing.map((code) => ISSUE_LABELS[code] ?? 'Periksa kembali isian pengingat ini.');
}

/** Tautan pembuka popup pengingat dari Radar; hanya nama dan jam, tanpa dosis. */
export function reminderDraftPrefill(draft: ChatReminderDraft): { title: string; times: string[] } {
  return { title: reminderDraftTitle(draft), times: [...draft.times] };
}
