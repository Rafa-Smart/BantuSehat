import type { ChatReminderDraft } from '../entities/chat';
import { localDateISO } from '../entities/reminder';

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

export interface ReminderDraftPrefill {
  title: string;
  times: string[];
  startOffsetDays?: number;
  durationDays?: number;
}

/** Isian awal popup pengingat dari chat: nama, jam, serta mulai dan lama bila disebut pengguna. Tanpa dosis. */
export function reminderDraftPrefill(draft: ChatReminderDraft): ReminderDraftPrefill {
  return {
    title: reminderDraftTitle(draft),
    times: [...draft.times],
    startOffsetDays: draft.startOffsetDays,
    durationDays: draft.durationDays,
  };
}

/** Ringkasan jadwal untuk kartu draf, misalnya "mulai besok, 3 hari"; kosong bila tidak disebut. */
export function reminderDraftScheduleLabel(draft: ChatReminderDraft): string {
  const parts: string[] = [];
  if (draft.startOffsetDays !== undefined) {
    parts.push(draft.startOffsetDays === 0 ? 'mulai hari ini' : draft.startOffsetDays === 1 ? 'mulai besok' : `mulai ${draft.startOffsetDays} hari lagi`);
  }
  if (draft.durationDays !== undefined) parts.push(`${draft.durationDays} hari`);
  return parts.join(', ');
}

function shiftDays(from: Date, days: number): Date {
  const next = new Date(from);
  next.setDate(next.getDate() + days);
  return next;
}

/**
 * Tanggal mulai dan selesai (YYYY-MM-DD, zona waktu perangkat) dari "besok" / "3 hari".
 * Lama dihitung inklusif: mulai besok selama 3 hari berarti besok, lusa, dan tulat. Kosong bila tidak disebut.
 */
export function resolveReminderDraftDates(
  prefill: Pick<ReminderDraftPrefill, 'startOffsetDays' | 'durationDays'>,
  today: Date = new Date(),
): { startDate?: string; endDate?: string } {
  const { startOffsetDays, durationDays } = prefill;
  if (startOffsetDays === undefined && durationDays === undefined) return {};
  const start = shiftDays(today, startOffsetDays ?? 0);
  return {
    startDate: localDateISO(start),
    endDate: durationDays !== undefined ? localDateISO(shiftDays(start, durationDays - 1)) : undefined,
  };
}
