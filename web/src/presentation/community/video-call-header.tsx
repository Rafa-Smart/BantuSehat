'use client';

import Link from 'next/link';
import { formatAppointmentStatus, formatCountdown, type Appointment } from '@/composition/community';
import { formatCommunityDateTime } from '@/domain/community/community-format';
import type { VideoCallView } from '@/domain/community/video-call-view';

interface VideoCallHeaderProps {
  appointment: Appointment | null;
  view: VideoCallView;
  active: boolean;
  remoteOnline: boolean;
}

export function VideoCallHeader({ appointment, view, active, remoteOnline }: VideoCallHeaderProps) {
  const { backHref, backLabel, peerLabel, timing } = view;
  return (
    <div className="rounded-[28px] bg-navy-900 p-7 text-white">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-bold text-sky-200">Konsultasi privat</p>
        <Link href={backHref} className="text-xs font-bold text-sky-200 underline hover:text-white">
          {backLabel}
        </Link>
      </div>
      <h1 className="mt-2 text-3xl font-bold">Ruang video dokter</h1>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-sky-100">
        Ruang dibuka lima menit sebelum jadwal yang sudah dikonfirmasi dan berakhir sesuai slot 20 menit.
        Jika lawan bicara belum hadir 5 menit setelah jadwal mulai, sesi ditutup otomatis agar kuota tetap hemat.
      </p>
      {appointment && (
        <div className="mt-4 flex flex-wrap gap-3 text-xs font-semibold text-sky-100">
          {peerLabel && <span className="rounded-full bg-white/10 px-3 py-1">{peerLabel}</span>}
          {appointment.doctor_slots?.starts_at && (
            <span className="rounded-full bg-white/10 px-3 py-1">
              Jadwal: {formatCommunityDateTime(appointment.doctor_slots.starts_at)}
            </span>
          )}
          <span className="rounded-full bg-white/10 px-3 py-1">
            Status: {formatAppointmentStatus(appointment.status)}
          </span>
          {active && timing.msUntilEnd > 0 && (
            <span className="rounded-full bg-teal-500/20 px-3 py-1 text-teal-100">
              Sisa waktu: {formatCountdown(timing.msUntilEnd)}
            </span>
          )}
          {active && (
            <span className="rounded-full bg-white/10 px-3 py-1">
              {remoteOnline ? 'Lawan bicara terhubung' : 'Menunggu lawan bicara…'}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
