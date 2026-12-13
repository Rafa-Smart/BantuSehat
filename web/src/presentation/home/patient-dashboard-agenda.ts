import { readAdherenceLogs } from '@/composition/reminders';
import type { Appointment } from '@/composition/community';
import { localDateISO, type PatientReminder } from '@/domain/entities/reminder';
import type { Agenda } from './patient-dashboard-shared';

/** Agenda satu hari: dosis pengingat aktif + kunjungan dokter terkonfirmasi, urut jam. */
export function buildDayAgenda(date: Date, reminders: PatientReminder[], appointments: Appointment[]): Agenda[] {
  const iso = localDateISO(date);
  const logs = readAdherenceLogs();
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
        done: logs.some(
          (l) =>
            l.reminderId === r.id &&
            l.actionDateIso === iso &&
            l.scheduledTime === time &&
            l.status === "taken",
        ),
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