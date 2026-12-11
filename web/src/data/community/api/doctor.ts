import { communityRequest } from '@/data/community/api/shared';

export interface DoctorSlot {
  id: string;
  starts_at: string;
  ends_at: string;
}

export interface Appointment {
  id: string;
  status: 'requested' | 'confirmed' | 'declined' | 'cancelled' | 'completed';
  note: string;
  doctor_note?: string;
  doctor_id: string;
  patient_id: string;
  patient_name?: string;
  doctor_name?: string;
  doctor_specialty?: string;
  daily_room_name?: string | null;
  server_now?: string;
  doctor_slots?: DoctorSlot;
}

export interface JoinCredentials {
  room_url: string;
  token: string;
  starts_at?: string;
  expires_at: string;
}

const APPOINTMENT_STATUS_LABELS: Record<Appointment['status'], string> = {
  requested: 'Menunggu konfirmasi',
  confirmed: 'Terkonfirmasi',
  declined: 'Ditolak dokter',
  cancelled: 'Dibatalkan',
  completed: 'Selesai',
};

export function formatAppointmentStatus(status: Appointment['status'] | string): string {
  return APPOINTMENT_STATUS_LABELS[status as Appointment['status']] ?? status;
}

export type AppointmentTimeState = 'upcoming' | 'ready' | 'live' | 'ended';

export function getAppointmentTimeState(
  startsAt?: string,
  endsAt?: string,
  nowMs: number = Date.now(),
): { state: AppointmentTimeState; msUntilOpen: number; msUntilEnd: number } {
  if (!startsAt) return { state: 'upcoming', msUntilOpen: 0, msUntilEnd: 0 };
  const startMs = new Date(startsAt).getTime();
  const endMs = endsAt ? new Date(endsAt).getTime() : startMs + 20 * 60 * 1000;
  const openMs = startMs - 5 * 60 * 1000;
  if (nowMs < openMs) return { state: 'upcoming', msUntilOpen: openMs - nowMs, msUntilEnd: endMs - nowMs };
  if (nowMs < startMs) return { state: 'ready', msUntilOpen: 0, msUntilEnd: endMs - nowMs };
  if (nowMs < endMs) return { state: 'live', msUntilOpen: 0, msUntilEnd: endMs - nowMs };
  return { state: 'ended', msUntilOpen: 0, msUntilEnd: 0 };
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hours > 0) return `${hours}j ${mins}m ${secs}d`;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getCommunityAppointment(appointmentId: string): Promise<Appointment> {
  return communityRequest<Appointment>(`/appointments/${appointmentId}`);
}
