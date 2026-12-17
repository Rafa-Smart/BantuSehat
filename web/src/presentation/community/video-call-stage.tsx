'use client';

import type { RefObject } from 'react';
import { formatAppointmentStatus, formatCountdown, type Appointment } from '@/composition/community';
import type { VideoCallView } from '@/domain/community/video-call-view';
import { LoadingSkeleton } from '../components/loading-skeleton';

interface VideoCallStageProps {
  container: RefObject<HTMLDivElement | null>;
  appointment: Appointment | null;
  view: VideoCallView;
  active: boolean;
  joining: boolean;
  loadingDetails?: boolean;
}

export function VideoCallStage({ container, appointment, view, active, joining, loadingDetails = false }: VideoCallStageProps) {
  const { timing } = view;
  return (
    <div className="relative h-[clamp(18rem,56vw,36rem)] w-full overflow-hidden rounded-2xl bg-navy-950">
      <div ref={container} className="h-full w-full" aria-label="Ruang video konsultasi" />
      {loadingDetails && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
          <LoadingSkeleton variant="list" count={1} label="Memuat detail janji" className="max-w-md" />
        </div>
      )}
      {!active && !joining && !loadingDetails && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6 text-center">
          <div className="max-w-md rounded-2xl border border-white/15 bg-navy-900 p-4 text-white sm:p-6">
            <p className="text-xs font-bold uppercase tracking-wider text-sky-300">Pre-call Lobby</p>
            {!appointment ? (
              <p className="mt-2 text-sm text-sky-100">Detail janji diperlukan sebelum ruang bisa dibuka.</p>
            ) : !view.isVideo ? (
              <p className="mt-2 text-sm text-sky-100">Ruang video hanya tersedia untuk janji jenis Video call.</p>
            ) : appointment.status === 'requested' ? (
              <p className="mt-2 text-sm text-sky-100">
                Janji ini masih menunggu konfirmasi dokter (maksimal 5 menit sebelum jadwal).
              </p>
            ) : appointment && appointment.status !== 'confirmed' ? (
              <p className="mt-2 text-sm text-sky-100">
                Sesi berstatus {formatAppointmentStatus(appointment.status)}. Ruang video tidak lagi aktif.
              </p>
            ) : timing.state === 'upcoming' ? (
              <>
                <p className="mt-2 text-sm text-sky-100">Ruang video akan terbuka dalam</p>
                <p className="mt-2 font-mono text-3xl font-extrabold text-white">
                  {formatCountdown(timing.msUntilOpen)}
                </p>
                <p className="mt-2 text-xs text-sky-200">
                  Tombol masuk otomatis aktif 5 menit sebelum jadwal dimulai.
                </p>
              </>
            ) : timing.state === 'ended' ? (
              <p className="mt-2 text-sm text-rose-200">
                Waktu konsultasi untuk jadwal ini sudah berakhir.
              </p>
            ) : (
              <p className="mt-2 text-sm text-sky-100">
                Ruang video siap. Pastikan kamera dan mikrofon Anda aktif, lalu klik &ldquo;Masuk konsultasi&rdquo;.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
