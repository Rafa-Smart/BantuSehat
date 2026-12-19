'use client';

import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import { SlotKindBadge } from './slot-badge';
import { formatCommunityDateTime } from '@/domain/community/community-format';
import { formatAppointmentStatus, getAppointmentTimeState, type Appointment } from '@/composition/community';
import type { DoctorDashboardState } from './use-doctor-dashboard';
import { VideoRoomLink } from './video-room-link';

export function DoctorAppointmentItem({ item, dash }: { item: Appointment; dash: DoctorDashboardState }) {
  const { act, doctorNotes, setDoctorNotes, savingNoteId, saveDoctorNote } = dash;
                  const timing = getAppointmentTimeState(
                    item.doctor_slots?.starts_at,
                    item.doctor_slots?.ends_at,
                  );
                  const canComplete =
                    timing.state === 'ready' || timing.state === 'live' || timing.state === 'ended';

  return (
    <div key={item.id} className="rounded-2xl border border-sky-100 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-bold text-navy-900">
            {item.patient_name || 'Pasien BantuSehat'}
          </p>
          <p className="text-xs text-text-muted">
            {item.doctor_slots?.starts_at
              ? formatCommunityDateTime(item.doctor_slots.starts_at)
              : 'Jadwal konsultasi'}
          </p>
        </div>
        <span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-800">
          {formatAppointmentStatus(item.status)}
        </span>
      </div>
      {item.note && (
        <p className="mt-2 rounded-xl bg-sky-50/70 px-3 py-2 text-sm text-text-body">
          <span className="font-semibold text-navy-900">Keluhan pasien:</span> {item.note}
        </p>
      )}
      {item.status === 'requested' && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={timing.state !== 'upcoming'}
            onClick={() => void act(item.id, 'confirm')}
            className="rounded-full bg-navy-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
          >
            Terima
          </button>
          <button
            type="button"
            onClick={() => void act(item.id, 'decline')}
            className="rounded-full border border-sky-200 px-4 py-2 text-xs font-bold text-navy-900"
          >
            Tolak
          </button>
          {timing.state !== 'upcoming' && (
            <span className="text-xs text-rose-700">
              Batas konfirmasi (5 menit sebelum mulai) sudah lewat.
            </span>
          )}
        </div>
      )}
      {item.status === 'confirmed' && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {item.doctor_slots?.kind === 'in_person' ? (
            <SlotKindBadge slot={item.doctor_slots} />
          ) : timing.state === 'ended' ? (
            <span className="text-xs font-semibold text-rose-700">Waktu sesi telah berakhir.</span>
          ) : (
            <VideoRoomLink
              appointmentId={item.id}
              className="inline-flex rounded-full bg-teal-700 px-4 py-2 text-xs font-bold text-white"
            >
              {timing.state === 'upcoming' ? 'Buka ruang tunggu' : 'Masuk video'}
            </VideoRoomLink>
          )}
          <button
            type="button"
            disabled={!canComplete}
            onClick={() => {
              if (window.confirm('Tandai konsultasi ini selesai?')) {
                void act(item.id, 'complete');
              }
            }}
            className="rounded-full border border-teal-200 bg-teal-50 px-4 py-2 text-xs font-bold text-teal-900 disabled:opacity-40"
          >
            Tandai Selesai
          </button>
          {timing.state === 'upcoming' && (
            <button
              type="button"
              onClick={() => void act(item.id, 'cancel')}
              className="rounded-full border border-rose-200 px-4 py-2 text-xs font-bold text-rose-700"
            >
              Batalkan janji
            </button>
          )}
        </div>
      )}
      {(item.status === 'confirmed' || item.status === 'completed') && (
        <div className="mt-4 border-t border-sky-100 pt-3">
          <label className="block text-xs font-bold text-navy-900">
            Catatan klinis / ringkasan konsultasi
            <textarea
              rows={2}
              maxLength={5000}
              value={doctorNotes[item.id] ?? ''}
              onChange={(e) =>
                setDoctorNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
              }
              placeholder="Catat ringkasan anamnesis, edukasi, atau saran tindak lanjut…"
              className="mt-1.5 block w-full rounded-xl border border-sky-200 bg-sky-50/30 p-2.5 text-xs font-normal text-navy-900 outline-none focus:border-sky-500"
            />
          </label>
          <button
            type="button"
            disabled={savingNoteId === item.id}
            onClick={() => void saveDoctorNote(item.id)}
            className="mt-2 rounded-full bg-navy-900 px-3.5 py-1.5 text-xs font-bold text-white disabled:opacity-50"
          >
            {savingNoteId === item.id ? <><BusySkeleton /> Menyimpan…</> : 'Simpan Catatan Klinis'}
          </button>
        </div>
      )}
    </div>
  );
}
