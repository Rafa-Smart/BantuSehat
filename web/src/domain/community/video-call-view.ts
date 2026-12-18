import type { Appointment, CommunityMember } from '@/domain/entities/community';
import { getAppointmentTimeState } from '@/domain/community/appointment-schedule';

const NO_SHOW_GRACE_MS = 5 * 60 * 1000;

/**
 * Batas menunggu lawan bicara: 5 menit setelah yang lebih akhir antara jadwal mulai dan waktu kita
 * bergabung. Peserta yang datang telat tidak boleh langsung terdepak oleh jadwal yang sudah lewat.
 */
export function noShowDeadlineMs(startsAtMs: number, joinedAtMs: number): number {
  return Math.max(startsAtMs, joinedAtMs) + NO_SHOW_GRACE_MS;
}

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
  const isDoctorViewer = isDoctorOwner || me?.role === 'doctor';
  const backHref = isDoctorViewer ? '/app/dokter/permintaan' : '/app/konsultasi';
  const backLabel = isDoctorViewer ? 'Kembali ke permintaan konsultasi' : 'Kembali ke Konsultasi Saya';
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
  const isVideo = Boolean(appointment?.doctor_slots && appointment.doctor_slots.kind !== 'in_person');
  const canJoinNow = isVideo && appointment?.status === 'confirmed' &&
    (timing.state === 'ready' || timing.state === 'live');
  const canComplete =
    isVideo && isDoctorOwner && appointment?.status === 'confirmed' && (timing.state === 'ready' || timing.state === 'live' || timing.state === 'ended');
  return { isDoctorOwner, isVideo, backHref, backLabel, peerLabel, timing, canJoinNow, canComplete };
}

export type VideoCallView = ReturnType<typeof deriveVideoCallView>;
