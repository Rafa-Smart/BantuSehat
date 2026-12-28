'use client';

import { WorkspacePageHeader, workspaceHeaderAction } from '../workspace/workspace-page-header';
import Link from 'next/link';
import { formatAppointmentStatus, formatCountdown, type Appointment } from '@/composition/community';
import { formatCommunityDateTime } from '@/domain/community/community-format';
import type { VideoCallView } from '@/domain/community/video-call-view';

interface VideoCallHeaderProps {
  appointment: Appointment | null;
  view: VideoCallView;
  active: boolean;
  remoteOnline: boolean;
  /** Mikrofon lawan bicara mengirim suara; null = belum diketahui. */
  peerMicOn?: boolean | null;
  /** Status mikrofon kita sendiri; null = belum diketahui. */
  selfMic?: 'on' | 'off' | 'blocked' | null;
}

export function VideoCallHeader({ appointment, view, active, remoteOnline, peerMicOn = null, selfMic = null }: VideoCallHeaderProps) {
  const { backHref, backLabel, peerLabel, timing } = view;
  return (
    <WorkspacePageHeader
      title="Ruang konsultasi video"
      eyebrow="Konsultasi privat"
      description="Ruang terbuka 5 menit sebelum jadwal yang sudah dikonfirmasi. Jika lawan bicara belum hadir, ruang menunggu sampai 5 menit setelah jadwal mulai atau sejak Anda masuk, mana yang lebih akhir."
      actions={<Link href={backHref} className={workspaceHeaderAction}>{backLabel}</Link>}
      details={appointment ? (
        <div className="flex flex-wrap gap-2 text-xs font-semibold text-sky-100">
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
          {active && (selfMic === 'off' || selfMic === 'blocked') && (
            <span role="status" className="rounded-full bg-rose-400/25 px-3 py-1 text-rose-100">
              {selfMic === 'blocked'
                ? 'Mikrofon Anda diblokir browser: suara tidak terkirim'
                : 'Mikrofon Anda mati: nyalakan di tombol mikrofon video'}
            </span>
          )}
          {active && remoteOnline && peerMicOn === false && (
            <span role="status" className="rounded-full bg-amber-400/20 px-3 py-1 text-amber-100">
              Suara lawan bicara belum masuk: minta mereka menyalakan mikrofon
            </span>
          )}
        </div>
      ) : null}
    />
  );
}
