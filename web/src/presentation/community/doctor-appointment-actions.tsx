'use client';

import { SlotKindBadge } from './slot-badge';
import { VideoRoomLink } from './video-room-link';
import type { Appointment } from '@/composition/community';
import type { DoctorAppointmentAction } from '@/domain/community/doctor-appointments';

const BTN = 'inline-flex min-h-10 flex-1 items-center justify-center rounded-full px-4 text-sm font-bold sm:flex-none';

interface ActionsProps {
  item: Appointment;
  timing: 'upcoming' | 'ready' | 'live' | 'ended';
  act: (id: string, action: DoctorAppointmentAction) => Promise<unknown> | void;
}

/** Tombol tindakan sesuai status janji dan waktu sesi. Tombol utama di kiri, tindakan berisiko di kanan. */
export function DoctorAppointmentActions({ item, timing, act }: ActionsProps) {
  const canComplete = timing !== 'upcoming';
  if (item.status === 'requested') {
    return (
      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={timing !== 'upcoming'} onClick={() => void act(item.id, 'confirm')} className={`${BTN} bg-navy-900 text-white disabled:opacity-40`}>
            Terima
          </button>
          <button type="button" onClick={() => void act(item.id, 'decline')} className={`${BTN} border border-sky-200 bg-white text-navy-900`}>
            Tolak
          </button>
        </div>
        {timing !== 'upcoming' && (
          <p className="text-xs font-semibold text-rose-700">Batas konfirmasi (5 menit sebelum mulai) sudah lewat.</p>
        )}
      </div>
    );
  }
  if (item.status !== 'confirmed') return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {item.doctor_slots?.kind === 'in_person' ? (
        <SlotKindBadge slot={item.doctor_slots} />
      ) : timing === 'ended' ? (
        <span className="text-xs font-semibold text-rose-700">Waktu sesi telah berakhir.</span>
      ) : (
        <VideoRoomLink appointmentId={item.id} className={`${BTN} bg-teal-700 text-white`}>
          {timing === 'upcoming' ? 'Buka ruang tunggu' : 'Masuk video'}
        </VideoRoomLink>
      )}
      <button
        type="button"
        disabled={!canComplete}
        onClick={() => {
          if (window.confirm('Tandai konsultasi ini selesai?')) void act(item.id, 'complete');
        }}
        className={`${BTN} border border-teal-200 bg-teal-50 text-teal-900 disabled:opacity-40`}
      >
        Tandai selesai
      </button>
      {timing === 'upcoming' && (
        <button type="button" onClick={() => void act(item.id, 'cancel')} className={`${BTN} border border-rose-200 bg-white text-rose-700`}>
          Batalkan janji
        </button>
      )}
    </div>
  );
}
