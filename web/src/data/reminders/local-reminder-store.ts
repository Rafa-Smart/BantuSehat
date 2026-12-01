import {
  STORAGE_KEY_ADHERENCE_LOGS,
  STORAGE_KEY_REMINDERS,
  localDateISO,
  type PatientAdherenceLog,
  type PatientReminder,
  type ReminderCategory,
} from '@/domain/entities/reminder';

export const LEGACY_STORAGE_KEY_REMINDERS = 'healty_local_reminders';

function notifyReminderStoreChanged(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('healty:reminders-updated'));
}

function scopedKey(key: string): string {
  const storage = getStorage();
  if (!storage) return key;
  try {
    const raw = storage.getItem('healty_multi_account_vault_v1');
    const registry = raw ? JSON.parse(raw) as { activeUserId?: unknown; accounts?: unknown[] } : null;
    const activeUserId = typeof registry?.activeUserId === 'string' ? registry.activeUserId : '';
    if (!activeUserId) return key;
    const scoped = `${key}:${activeUserId}`;
    // Safe one-account migration for pre-vault local data. With multiple accounts,
    // the former global key has no reliable owner and must not be reassigned.
    if (!storage.getItem(scoped) && registry?.accounts?.length === 1) {
      const legacy = storage.getItem(key);
      if (legacy) {
        storage.setItem(scoped, legacy);
        storage.removeItem(key);
      }
    }
    return scoped;
  } catch {
    return key;
  }
}

export interface ScheduleReminderInput {
  title: string;
  type: ReminderCategory;
  times: string[];
  startDate?: string;
  endDate?: string;
  instructions?: string;
  source?: 'manual' | 'triage_chat' | 'wound_scan';
}

function getStorage(): Storage | null {
  if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) {
    return null;
  }
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export function readPatientReminders(): PatientReminder[] {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(scopedKey(STORAGE_KEY_REMINDERS));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as PatientReminder[]) : [];
  } catch {
    return [];
  }
}

export function writePatientReminders(reminders: PatientReminder[], emitChange = true): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(scopedKey(STORAGE_KEY_REMINDERS), JSON.stringify(reminders));
    if (emitChange) notifyReminderStoreChanged();
    return true;
  } catch {
    return false;
  }
}

export function readAdherenceLogs(): PatientAdherenceLog[] {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(scopedKey(STORAGE_KEY_ADHERENCE_LOGS));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as PatientAdherenceLog[]) : [];
  } catch {
    return [];
  }
}

export function writeAdherenceLogs(logs: PatientAdherenceLog[]): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(scopedKey(STORAGE_KEY_ADHERENCE_LOGS), JSON.stringify(logs));
    notifyReminderStoreChanged();
    return true;
  } catch {
    return false;
  }
}

/**
 * Menjadwalkan pengingat baru ke store standar V1 (`healty_reminders_v1`)
 * sekaligus menjaga sinkronisasi kunci legacy (`healty_local_reminders`).
 */
export function scheduleLocalReminder(input: ScheduleReminderInput): PatientReminder {
  const nowIso = new Date().toISOString();
  const id = crypto.randomUUID();
  const normalizedTimes = input.times && input.times.length > 0 ? input.times : ['08:00'];
  const startDate = input.startDate || localDateISO();

  const reminder: PatientReminder = {
    id,
    title: input.title,
    type: input.type,
    times: normalizedTimes,
    startDate,
    endDate: input.endDate,
    instructions: input.instructions,
    enabled: true,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
    source: input.source ?? 'triage_chat',
  };

  const storage = getStorage();
  if (!storage) {
    throw new Error('Penyimpanan browser tidak tersedia.');
  }

  const currentV1 = readPatientReminders();
  storage.setItem(scopedKey(STORAGE_KEY_REMINDERS), JSON.stringify([...currentV1, reminder]));
  notifyReminderStoreChanged();

  const legacyRaw = storage.getItem(scopedKey(LEGACY_STORAGE_KEY_REMINDERS));
  const legacyList = legacyRaw ? (JSON.parse(legacyRaw) as unknown[]) : [];
  const safeLegacyList = Array.isArray(legacyList) ? legacyList : [];
  safeLegacyList.push({
    id,
    ...input,
    times: normalizedTimes,
    startDate,
    createdAt: nowIso,
  });
  storage.setItem(scopedKey(LEGACY_STORAGE_KEY_REMINDERS), JSON.stringify(safeLegacyList));

  return reminder;
}
