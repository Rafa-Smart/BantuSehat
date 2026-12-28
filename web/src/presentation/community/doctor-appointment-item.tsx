'use client';

import { formatCommunityClock } from '@/domain/community/community-format';
import { formatAppointmentStatus, getAppointmentTimeState, type Appointment } from '@/composition/community';
import { DoctorAppointmentActions } from './doctor-appointment-actions';
import { DoctorAppointmentNote } from './doctor-appointment-note';
import type { DoctorDashboardState } from './use-doctor-dashboard';

const STATUS_STYLE: Record<string, string> = {
  requested: 'bg-amber-100 text-amber-900',
  confirmed: 'bg-sky-100 text-sky-900',
  completed: 'bg-emerald-100 text-emerald-900',
  declined: 'bg-rose-100 text-rose-800',
  cancelled: 'bg-slate-200 text-slate-700',
  no_show: 'bg-slate-200 text-slate-700',
};

const dayOf = (iso: string) => new Intl.DateTimeFormat('id-ID', { day: 'numeric' }).format(new Date(iso));
const monthOf = (iso: string) => new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(new Date(iso));
const weekdayOf = (iso: string) => new Intl.DateTimeFormat('id-ID', { weekday: 'long' }).format(new Date(iso));

/** Kartu satu janji: tanggal di kiri, pasien dan keluhan di tengah, tindakan di bawah, catatan terlipat. */
export function DoctorAppointmentItem({ item, dash }: { item: Appointment; dash: DoctorDashboardState }) {
  const slot = item.doctor_slots;
  const timing = getAppointmentTimeState(slot?.starts_at, slot?.ends_at).state;
  const inPerson = slot?.kind === 'in_person';
  const hasActions = item.status === 'requested' || item.status === 'confirmed';
  const notable = item.status === 'confirmed' || item.status === 'completed';

  return (
    <article className="overflow-hidden rounded-2xl border border-sky-100 bg-white shadow-xs">
      <div className="flex gap-3 p-4 sm:gap-4 sm:p-5">
        {slot?.starts_at ? (
          <div aria-hidden="true" className="flex h-16 w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-navy-900 text-white sm:h-[72px] sm:w-16">
            <span className="text-2xl font-extrabold leading-none">{dayOf(slot.starts_at)}</span>
            <span className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-sky-200">{monthOf(slot.starts_at)}</span>
          </div>
        ) : null}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
            <h3 className="min-w-0 break-words text-base font-bold text-navy-900 sm:text-lg">{item.patient_name || 'Pasien BantuSehat'}</h3>
            <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_STYLE[item.status] ?? 'bg-sky-50 text-sky-800'}`}>
              {formatAppointmentStatus(item.status)}
            </span>
          </div>
          {slot?.starts_at ? (
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-text-body">
              <span className="font-semibold text-navy-900">{weekdayOf(slot.starts_at)}</span>
              <span>{formatCommunityClock(slot.starts_at)}{slot.ends_at ? `–${formatCommunityClock(slot.ends_at)}` : ''}</span>
              <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${inPerson ? 'bg-amber-50 text-amber-800' : 'bg-sky-50 text-sky-800'}`}>
                {inPerson ? 'Tatap muka' : 'Video call'}
              </span>
            </p>
          ) : (
            <p className="mt-1 text-sm text-text-muted">Jadwal konsultasi</p>
          )}
          {inPerson && slot?.location ? <p className="mt-1 text-xs text-text-muted">Lokasi: {slot.location}</p> : null}
          {item.note && (
            <blockquote className="mt-3 rounded-xl border-l-4 border-sky-300 bg-sky-50/70 px-3 py-2 text-sm text-text-body">
              <span className="block text-xs font-bold text-navy-900">Keluhan pasien</span>
              {item.note}
            </blockquote>
          )}
        </div>
      </div>
      {hasActions && (
        <div className="border-t border-sky-100 bg-slate-50/70 px-4 py-3 sm:px-5">
          <DoctorAppointmentActions item={item} timing={timing} act={dash.act} />
        </div>
      )}
      {notable && <DoctorAppointmentNote id={item.id} dash={dash} />}
    </article>
  );
}
