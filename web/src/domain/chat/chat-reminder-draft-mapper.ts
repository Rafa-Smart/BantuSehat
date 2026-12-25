import type { ChatReminderDraft } from '../entities/chat';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function positiveDays(value: unknown, min: number, max: number): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : undefined;
}

/** Memetakan satu draf dari API; data yang tidak lengkap diabaikan, bukan ditebak. */
export function mapChatReminderDraft(raw: unknown): ChatReminderDraft | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  if (typeof data.name !== 'string' || data.name.trim() === '') return null;
  const times = Array.isArray(data.times)
    ? data.times.filter((t): t is string => typeof t === 'string' && TIME_PATTERN.test(t))
    : [];
  const missing = Array.isArray(data.missing)
    ? data.missing.filter((m): m is string => typeof m === 'string')
    : [];
  const bpomRef = typeof data.bpom_ref === 'string' && data.bpom_ref !== '' ? data.bpom_ref : undefined;
  const matchedName =
    typeof data.matched_name === 'string' && data.matched_name !== '' ? data.matched_name : undefined;
  return {
    name: data.name.trim(),
    matchedName,
    bpomRef,
    times: [...new Set(times)].sort(),
    missing,
    verified: bpomRef !== undefined,
    startOffsetDays: positiveDays(data.start_offset_days, 0, 30),
    durationDays: positiveDays(data.duration_days, 1, 365),
  };
}

export function mapChatReminderDrafts(raw: unknown): ChatReminderDraft[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(mapChatReminderDraft).filter((draft): draft is ChatReminderDraft => draft !== null);
}
