import { useState } from 'react';
import { LocalHospitalIcon, PhoneInTalkIcon } from '../components/icons';
import { formatAppointmentStatus, formatCountdown, getAppointmentTimeState, type Appointment } from '@/composition/community';
import { SlotKindBadge } from './slot-badge';
import { ConsultationSoapList } from './consultation-soap-list';
import { PatientSharedNote } from './patient-shared-note';
import { VideoRoomLink } from './video-room-link';

const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));

export function AppointmentCard({ item, nowMs, onCancel, onToggleSaved }: {
  item: Appointment; nowMs: number; onCancel: (id: string) => void;
  onToggleSaved: (id: string, saved: boolean) => void | Promise<void>;
}) {
  const [showSoap, setShowSoap] = useState(false);
  const timing = getAppointmentTimeState(item.doctor_slots?.starts_at, item.doctor_slots?.ends_at, nowMs);
  const canJoin = item.status === 'confirmed' && (timing.state === 'ready' || timing.state === 'live');
  const canCancel = (item.status === 'requested' || item.status === 'confirmed') && timing.state === 'upcoming';

  return (
    <article className="overflow-hidden rounded-[26px] bg-white/95 p-4 shadow-sm ring-1 ring-sky-100/90 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-100 text-sky-800"><LocalHospitalIcon size={22} /></span>
          <div className="min-w-0">
            <h2 className="text-base font-bold leading-tight text-navy-900 sm:text-lg">{item.doctor_name || 'Dokter Terverifikasi'}</h2>
            <p className="mt-1 text-xs font-medium text-text-muted">{item.doctor_specialty || 'Dokter'}</p>
          </div>
        </div>
        <span className="w-fit rounded-full bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-800 ring-1 ring-sky-100">{formatAppointmentStatus(item.status)}</span>
      </div>

      <div className="mt-5 grid gap-2 rounded-2xl bg-slate-50/85 p-3 text-xs text-text-body sm:grid-cols-2 sm:gap-4 sm:p-4">
        <p><span className="mb-1 block font-semibold text-text-muted">Jadwal</span><span className="font-bold text-navy-900">{item.doctor_slots?.starts_at ? formatDateTime(item.doctor_slots.starts_at) : 'Menunggu jadwal'}</span></p>
        <p><span className="mb-1 block font-semibold text-text-muted">Jenis pertemuan</span><span className="font-bold text-navy-900">{item.doctor_slots?.kind === 'in_person' ? 'Tatap muka' : 'Video konsultasi'}</span></p>
      </div>

      {item.note && (
        <p className="mt-4 rounded-xl border-l-[3px] border-sky-300 bg-sky-50/60 px-3.5 py-2.5 text-sm leading-relaxed text-text-body">
          <span className="font-semibold text-navy-900">Keluhan Anda:</span> {item.note}
        </p>
      )}

      <PatientSharedNote item={item} onToggleSaved={onToggleSaved} />

      {(item.status === 'confirmed' || item.status === 'completed') && (
        <div className="mt-3">
          <button type="button" onClick={() => setShowSoap((open) => !open)} aria-expanded={showSoap} className="min-h-10 cursor-pointer rounded-xl border border-sky-200 px-4 py-2 text-xs font-bold text-navy-900 hover:bg-sky-50">
            {showSoap ? 'Sembunyikan SOAP yang saya kirim' : 'Lihat SOAP yang saya kirim'}
          </button>
          {showSoap && (
            <div className="mt-3">
              <ConsultationSoapList appointmentId={item.id} emptyText="Anda belum mengirim SOAP di konsultasi ini. Kirim dari panel SOAP di ruang video saat sesi berlangsung." />
            </div>
          )}
        </div>
      )}

      {item.status === 'confirmed' && (
        <div className="mt-5 flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:flex-wrap sm:items-center">
          {item.doctor_slots?.kind === 'in_person' ? (
            <SlotKindBadge slot={item.doctor_slots} />
          ) : canJoin ? (
            <VideoRoomLink appointmentId={item.id} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"><PhoneInTalkIcon size={16} />Masuk ruang video</VideoRoomLink>
          ) : timing.state === 'upcoming' ? (
            <VideoRoomLink appointmentId={item.id} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-sky-200 px-4 py-2 text-center text-xs font-bold text-navy-900 transition-colors hover:bg-sky-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600">
              Buka ruang tunggu (buka dalam {formatCountdown(timing.msUntilOpen)})
            </VideoRoomLink>
          ) : (
            <span className="text-xs font-semibold text-rose-700">Waktu sesi telah berakhir.</span>
          )}
          {canCancel && (
            <button type="button" onClick={() => onCancel(item.id)} className="min-h-11 rounded-xl border border-rose-200 px-4 py-2 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600">Batalkan janji</button>
          )}
        </div>
      )}

      {item.status === 'requested' && canCancel && (
        <div className="mt-5 border-t border-slate-100 pt-4">
          <button type="button" onClick={() => onCancel(item.id)} className="min-h-11 w-full rounded-xl border border-rose-200 px-4 py-2 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 sm:w-auto">Batalkan permintaan</button>
        </div>
      )}
    </article>
  );
}
