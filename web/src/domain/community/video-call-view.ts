import type { Appointment, CommunityMember } from '@/domain/entities/community';
import { getAppointmentTimeState } from '@/domain/community/appointment-schedule';

export interface VideoCallViewInput {
  appointment: Appointment | null;
  me: CommunityMember | null;
  startsAt: string | null;
  expiresAt: string | null;
  nowMs: number;
}

/** Turunan tampilan layar video call: peran, tautan kembali, label lawan bicara, waktu, dan izin tombol. */
export function deriveVideoCallView({ appointment, me, startsAt, expiresAt, nowMs }: VideoCallViewInput) {
  const isDoctorOwner = Boolean(me && appointment && me.user_id === appointment.doctor_id);
  const backHref = isDoctorOwner || me?.role === 'doctor' ? '/app/dokter' : '/app/konsultasi';
  const backLabel = isDoctorOwner || me?.role === 'doctor' ? 'Kembali ke Dashboard Dokter' : 'Kembali ke Konsultasi';
  const peerLabel = appointment
    ? isDoctorOwner
      ? `Pasien: ${appointment.patient_name || 'Pasien BantuSehat'}`
      : `Dokter: ${appointment.doctor_name || 'Dokter Terverifikasi'}`
    : null;
  const timing = getAppointmentTimeState(
    startsAt ?? appointment?.doctor_slots?.starts_at,
    expiresAt ?? appointment?.doctor_slots?.ends_at,
    nowMs,
  );
  const canJoinNow =
    !appointment ||
    (appointment.status === 'confirmed' && (timing.state === 'ready' || timing.state === 'live'));
  const canComplete =
    isDoctorOwner && appointment?.status === 'confirmed' && (timing.state === 'ready' || timing.state === 'live' || timing.state === 'ended');
  return { isDoctorOwner, backHref, backLabel, peerLabel, timing, canJoinNow, canComplete };
}

export type VideoCallView = ReturnType<typeof deriveVideoCallView>;
