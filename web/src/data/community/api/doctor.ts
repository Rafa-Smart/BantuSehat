import { communityRequest } from '@/data/community/api/shared';
import type { Appointment } from '@/domain/entities/community';

export type { Appointment, DoctorSlot } from '@/domain/entities/community';
export {
  formatAppointmentStatus,
  formatCountdown,
  getAppointmentTimeState,
  type AppointmentTimeState,
} from '@/domain/community/appointment-schedule';

export interface JoinCredentials {
  room_url: string;
  token: string;
  starts_at?: string;
  expires_at: string;
}

export function getCommunityAppointment(appointmentId: string): Promise<Appointment> {
  return communityRequest<Appointment>(`/appointments/${appointmentId}`);
}
