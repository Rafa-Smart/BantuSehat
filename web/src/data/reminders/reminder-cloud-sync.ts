import type { PatientAdherenceLog, PatientReminder } from '@/domain/entities/reminder';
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
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
  const reminders = readPatientReminders();
  const logs = readAdherenceLogs();
  try {
    const response = await fetch('/api/healty/reminders/sync', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        reminders: reminders.map(toApiReminder),
        adherence_logs: logs.map((log: PatientAdherenceLog) => ({
          id: log.id,
          reminder_id: log.reminderId,
          scheduled_time: `${log.actionDateIso}T${log.actionTime}:00`,
          recorded_at: new Date(`${log.actionDateIso}T${log.actionTime}:00`).toISOString(),
          action: log.status === 'taken' ? 'taken' : 'skipped',
        })),
      }),
      cache: 'no-store',
    });
    if (!response.ok) {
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
    const payload = await response.json() as { active_reminders?: ApiReminder[] };
    if (!Array.isArray(payload.active_reminders)) return null;

    const serverActive = payload.active_reminders.map(fromApiReminder);
    const tombstones = reminders.filter((item) => !item.enabled);
    const merged = [...serverActive, ...tombstones.filter((item) => !serverActive.some((active) => active.id === item.id))];
    writePatientReminders(merged, false);
    return merged;
  } catch {
    return null;
  }
}
