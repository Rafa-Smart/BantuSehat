import { readAdherenceLogs } from '@/composition/reminders';
import type { Appointment } from '@/composition/community';
import { localDateISO, type PatientAdherenceLog, type PatientReminder } from '@/domain/entities/reminder';
import type { Agenda } from './patient-dashboard-shared';

/** Kunci dosis yang sudah dicatat, agar pengecekan O(1) per dosis, bukan menyisir seluruh log. */
function takenDoseKeys(logs: PatientAdherenceLog[]): Set<string> {
  const keys = new Set<string>();
  for (const l of logs) {
    if (l.status === 'taken') keys.add(`${l.reminderId}|${l.actionDateIso}|${l.scheduledTime}`);
  }
  return keys;
}
/** Agenda satu hari: dosis pengingat aktif + kunjungan dokter terkonfirmasi, urut jam. */
export function buildDayAgenda(
  date: Date,
  reminders: PatientReminder[],
  appointments: Appointment[],
  logs: PatientAdherenceLog[] = readAdherenceLogs(),
): Agenda[] {
  return agendaForDay(date, reminders, appointments, takenDoseKeys(logs), localDateISO());
}

export function buildWeekAgenda(
  dates: Date[], reminders: PatientReminder[], appointments: Appointment[], logs: PatientAdherenceLog[],
): Agenda[][] {
  const takenKeys = takenDoseKeys(logs);
  const today = localDateISO();
  return dates.map((date) => agendaForDay(date, reminders, appointments, takenKeys, today));
}

function agendaForDay(
  date: Date, reminders: PatientReminder[], appointments: Appointment[], takenKeys: Set<string>, today: string,
): Agenda[] {
  const iso = localDateISO(date);
  const doses: Agenda[] = reminders
    .filter(
      (r) =>
        r.enabled &&
        !r.deletedAtIso &&
        r.startDate <= iso &&
        (!r.endDate || r.endDate >= iso),
    )
    .flatMap((r) =>
      r.times.map((time) => ({
        id: `${r.id}-${time}`,
        time,
        title: r.title,
        kind: "obat" as const,
        href: "/app/pengingat",
        reminderId: r.id,
        reminderType: r.type,
        actionable: iso === today,
        done: takenKeys.has(`${r.id}|${iso}|${time}`),
      })),
    );
  const visits: Agenda[] = appointments
    .filter(
      (a) =>
        a.status === "confirmed" &&
        a.doctor_slots?.starts_at &&
        localDateISO(new Date(a.doctor_slots.starts_at)) === iso,
    )
    .map((a) => ({
      id: a.id,
      time: new Date(a.doctor_slots!.starts_at).toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      title: a.doctor_name
        ? `Konsultasi ${a.doctor_name}`
        : "Konsultasi Online",
      kind: "dokter",
      href: "/app/konsultasi",
      done: false,
    }));
  return [...doses, ...visits].sort((a, b) => a.time.localeCompare(b.time));
}
