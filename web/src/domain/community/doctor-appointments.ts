import type { Appointment } from '@/domain/entities/community';
import { SLOT_MIN_LEAD_MS } from './slot-lead';

export type DoctorAppointmentTab = 'requested' | 'confirmed' | 'history';

const HISTORY_STATUSES = ['completed', 'declined', 'cancelled', 'no_show'];

export type DoctorAppointmentAction = 'confirm' | 'decline' | 'cancel' | 'complete';

/** Tab tempat janji berada setelah tindakan, agar kartunya tidak "hilang" dari tab yang sedang dibuka. */
export function tabAfterAction(action: DoctorAppointmentAction): DoctorAppointmentTab {
  return action === 'confirm' ? 'confirmed' : 'history';
}

export function minSlotDateTimeLocal(): string {
  const minDate = new Date(Date.now() + SLOT_MIN_LEAD_MS);
  const offsetMs = minDate.getTimezoneOffset() * 60 * 1000;
  return new Date(minDate.getTime() - offsetMs).toISOString().slice(0, 16);
}

export function countDoctorAppointments(appointments: Appointment[]) {
  return {
    requested: appointments.filter((a) => a.status === 'requested').length,
    confirmed: appointments.filter((a) => a.status === 'confirmed').length,
    history: appointments.filter((a) => HISTORY_STATUSES.includes(a.status)).length,
  };
}

export function filterDoctorAppointments(appointments: Appointment[], tab: DoctorAppointmentTab): Appointment[] {
  if (tab === 'history') return appointments.filter((a) => HISTORY_STATUSES.includes(a.status));
  return appointments.filter((a) => a.status === tab);
}

export const countCompletedAppointments = (appointments: Appointment[]): number =>
  appointments.filter((a) => a.status === 'completed').length;
