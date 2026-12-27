import type { PatientAdherenceLog, PatientReminder } from '@/domain/entities/reminder';
import { CSRF_HEADER } from '@/core/security/csrf';
import { readAdherenceLogs, readPatientReminders, writeAdherenceLogs, writePatientReminders } from './local-reminder-store';

type ApiReminder = {
  id: string;
  title: string;
  reminder_type: 'medication' | 'wound_care';
  dosage_instructions?: string | null;
  scheduled_times: string[];
  start_date: string;
  end_date?: string | null;
  is_active: boolean;
  source: 'manual' | 'triage_chat' | 'wound_scan';
  updated_at?: string | null;
};

type ApiDoseState = {
  id: string;
  reminder_id: string;
  scheduled_date: string;
  scheduled_time: string;
  status: 'pending' | 'taken';
  taken_at: string | null;
};

function reconcileDoseStates(states: ApiDoseState[]): void {
  const existing = readAdherenceLogs();
  let next = [...existing];
  const reminders = readPatientReminders();
  for (const state of states) {
    const matches = (log: PatientAdherenceLog) =>
      log.reminderId === state.reminder_id && log.actionDateIso === state.scheduled_date &&
      log.scheduledTime === state.scheduled_time;
    next = next.filter((log) => !matches(log));
    if (state.status === 'taken') {
      const takenAt = state.taken_at ? new Date(state.taken_at) : new Date();
      next.unshift({
        id: state.id,
        reminderId: state.reminder_id,
        reminderTitle: reminders.find((item) => item.id === state.reminder_id)?.title ?? 'Obat',
        actionDateIso: state.scheduled_date,
        actionTime: `${String(takenAt.getHours()).padStart(2, '0')}:${String(takenAt.getMinutes()).padStart(2, '0')}`,
        scheduledTime: state.scheduled_time,
        status: 'taken',
      });
    }
  }
  if (JSON.stringify(next) !== JSON.stringify(existing)) writeAdherenceLogs(next);
}

export async function updateCloudDoseState(
  reminderId: string, scheduledDate: string, scheduledTime: string, action: 'confirm' | 'correct',
): Promise<void> {
  const response = await fetch(`/api/healty/reminders/doses/${action}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify({ reminder_id: reminderId, scheduled_date: scheduledDate, scheduled_time: scheduledTime }),
  });
  if (!response.ok) throw new Error('Status dosis gagal disimpan. Coba lagi saat koneksi tersedia.');
  const state = await response.json() as ApiDoseState;
  reconcileDoseStates([state]);
}

export type ReminderSyncIssue = 'offline' | 'consent' | 'server';
export interface ReminderSyncStatus {
  issue: ReminderSyncIssue;
  message: string;
}

let lastSyncStatus: ReminderSyncStatus | null = null;

/** Status sinkron terakhir agar beranda dapat menjelaskan kenapa data pengingat belum tampil. */
export function getReminderSyncStatus(): ReminderSyncStatus | null {
  return lastSyncStatus;
}

/** Laporkan kegagalan konfirmasi dosis agar banner sinkron menampilkannya. */
export function reportReminderServerIssue(message: string): void {
  setSyncStatus({ issue: 'server', message });
}

function setSyncStatus(next: ReminderSyncStatus | null): void {
  const changed = (lastSyncStatus?.issue ?? null) !== (next?.issue ?? null);
  lastSyncStatus = next;
  if (changed && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('healty:reminders-updated'));
  }
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Upgrade IDs created by older browser versions before sending to UUID columns. */
function migrateLegacyIds(
  reminders: PatientReminder[],
  logs: PatientAdherenceLog[],
): { reminders: PatientReminder[]; logs: PatientAdherenceLog[] } {
  const replacements = new Map<string, string>();
  const migratedReminders = reminders.map((item) => {
    if (UUID_PATTERN.test(item.id)) return item;
    const id = crypto.randomUUID();
    replacements.set(item.id, id);
    return { ...item, id };
  });
  const migratedLogs = logs.map((item) => ({
    ...item,
    id: UUID_PATTERN.test(item.id) ? item.id : crypto.randomUUID(),
    reminderId: replacements.get(item.reminderId) ?? item.reminderId,
  }));
  if (replacements.size || migratedLogs.some((item, index) => item !== logs[index] && item.id !== logs[index]?.id)) {
    writePatientReminders(migratedReminders, false);
    writeAdherenceLogs(migratedLogs);
  }
  return { reminders: migratedReminders, logs: migratedLogs };
}

function toApiReminder(item: PatientReminder): ApiReminder {
  return {
    id: item.id,
    title: item.title,
    reminder_type: item.type,
    dosage_instructions: item.instructions ?? null,
    scheduled_times: item.times,
    start_date: item.startDate,
    end_date: item.endDate ?? null,
    is_active: item.enabled,
    source: item.source ?? (item.type === 'wound_care' ? 'wound_scan' : 'manual'),
    updated_at: item.updatedAtIso ?? item.createdAtIso,
  };
}

function fromApiReminder(item: ApiReminder): PatientReminder {
  const updatedAt = item.updated_at ?? new Date().toISOString();
  return {
    id: item.id,
    title: item.title,
    type: item.reminder_type,
    times: item.scheduled_times,
    startDate: item.start_date,
    endDate: item.end_date ?? undefined,
    instructions: item.dosage_instructions ?? undefined,
    enabled: item.is_active,
    createdAtIso: updatedAt,
    updatedAtIso: updatedAt,
    source: item.source,
  };
}

export async function syncRemindersWithCloud(): Promise<PatientReminder[] | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    setSyncStatus({ issue: 'offline', message: 'Tidak ada koneksi. Pengingat tetap tersimpan di perangkat ini.' });
    return null;
  }
  const { reminders, logs } = migrateLegacyIds(readPatientReminders(), readAdherenceLogs());
  try {
    const response = await fetch('/api/healty/reminders/sync', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify({
        reminders: reminders.map(toApiReminder),
        adherence_logs: logs.map((log: PatientAdherenceLog) => ({
          id: log.id,
          reminder_id: log.reminderId,
          scheduled_time: `${log.actionDateIso}T${log.scheduledTime ?? log.actionTime}:00`,
          recorded_at: new Date(`${log.actionDateIso}T${log.actionTime}:00`).toISOString(),
          action: log.status === 'taken' ? 'taken' : 'skipped',
        })),
      }),
      cache: 'no-store',
    });
    if (!response.ok) {
      setSyncStatus(response.status === 403
        ? { issue: 'consent', message: 'Pengingat belum bisa dikirim ke server. Aktifkan persetujuan pemrosesan data kesehatan di Pengaturan.' }
        : { issue: 'server', message: 'Sinkronisasi pengingat gagal. Coba lagi beberapa saat lagi.' });
      let detail: string | undefined;
      try {
        const errorBody = await response.json() as { detail?: unknown };
        if (typeof errorBody.detail === 'string') detail = errorBody.detail;
      } catch {
        // The response may not contain JSON.
      }
      console.warn('[ReminderSync] Cloud sync rejected', {
        status: response.status,
        detail,
        hint: response.status === 403
          ? 'The API requires active patient privacy consent for reminder sync.'
          : undefined,
      });
      return null;
    }
    const payload = await response.json() as { active_reminders?: ApiReminder[]; dose_states?: ApiDoseState[] };
    if (!Array.isArray(payload.active_reminders)) {
      setSyncStatus({ issue: 'server', message: 'Respons sinkronisasi pengingat tidak valid.' });
      return null;
    }
    setSyncStatus(null);

    const serverActive = payload.active_reminders.map(fromApiReminder);
    const tombstones = reminders.filter((item) => !item.enabled);
    const merged = [...serverActive, ...tombstones.filter((item) => !serverActive.some((active) => active.id === item.id))];
    writePatientReminders(merged, false);
    if (Array.isArray(payload.dose_states)) reconcileDoseStates(payload.dose_states);
    return merged;
  } catch {
    setSyncStatus({ issue: 'server', message: 'Sinkronisasi pengingat gagal. Coba lagi beberapa saat lagi.' });
    return null;
  }
}
