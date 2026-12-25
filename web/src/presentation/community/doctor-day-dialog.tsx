'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { formatAppointmentStatus } from '@/domain/community/appointment-schedule';
import { formatClock, formatDayHeading } from '@/domain/community/schedule-calendar';
import type { Appointment, DoctorSlot } from '@/domain/entities/community';
import type { SlotUpdatePayload } from '@/domain/community/slot-update';
import type { SlotFeedback } from './use-doctor-actions';
import { DoctorSlotEditForm } from './doctor-slot-edit-form';
import { DoctorSlotForm } from './doctor-slot-form';
import { SlotKindBadge } from './slot-badge';
import type { SlotFormState } from './use-slot-form';

interface DoctorDayDialogProps {
  dayKey: string;
  daySlots: DoctorSlot[];
  appointments: Appointment[];
  form: SlotFormState;
  busy: boolean;
  feedback: SlotFeedback | null;
  onClose: () => void;
  onSubmit: (event: React.FormEvent) => void;
  onCloseSlot: (id: string) => void;
  onUpdateSlot: (id: string, payload: SlotUpdatePayload) => Promise<boolean>;
}

const BORDER_BY_STATUS: Record<string, string> = {
  requested: 'border-amber-500',
  confirmed: 'border-teal-600',
};

/** Popup pengelolaan jadwal untuk satu tanggal: daftar slot, tutup slot kosong, dan tambah jadwal baru. */
export function DoctorDayDialog({ dayKey, daySlots, appointments, form, busy, feedback, onClose, onSubmit, onCloseSlot, onUpdateSlot }: DoctorDayDialogProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const feedbackRef = useRef<HTMLParagraphElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    panelRef.current?.focus();
  }, []);

  useEffect(() => {
    feedbackRef.current?.scrollIntoView({ block: 'nearest' });
  }, [feedback]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/40 p-0 backdrop-blur-xs sm:items-center sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-t-[28px] bg-white shadow-[0_24px_70px_rgba(11,64,87,0.25)] focus:outline-none sm:rounded-[28px]">
        <header className="flex items-start justify-between gap-3 border-b border-sky-100 p-5 sm:p-6">
          <div>
            <h2 id={titleId} className="text-lg font-bold text-navy-900">Jadwal {formatDayHeading(dayKey)}</h2>
            <p className="mt-0.5 text-xs text-text-muted">Tutup slot yang belum dipesan, atau tambah jadwal baru untuk tanggal ini.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup popup jadwal" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-text-muted hover:bg-sky-50 hover:text-navy-900">✕</button>
        </header>

        <div className="space-y-5 overflow-y-auto p-5 sm:p-6">
          {feedback && (
            <p
              ref={feedbackRef}
              role={feedback.tone === 'error' ? 'alert' : 'status'}
              className={`rounded-xl p-3 text-sm font-semibold ${feedback.tone === 'error' ? 'bg-rose-50 text-rose-800' : 'bg-teal-50 text-teal-800'}`}
            >
              {feedback.text}
            </p>
          )}
          <section aria-labelledby={`${titleId}-slots`}>
            <h3 className="text-sm font-bold text-navy-900">Slot terdaftar ({daySlots.length})</h3>
            <div className="mt-3 space-y-2">
              {daySlots.length === 0 && <p className="rounded-xl bg-sky-50 p-4 text-sm text-text-muted">Belum ada jadwal di tanggal ini.</p>}
              {daySlots.map((slot) => {
                const booked = appointments.find((a) => a.id === slot.appointment_id);
                return (
                  <div key={slot.id} className={`rounded-xl border-l-4 bg-sky-50 p-3 text-sm text-navy-800 ${BORDER_BY_STATUS[slot.booking_status ?? ''] ?? 'border-sky-300'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <strong>{formatClock(slot.starts_at)}–{formatClock(slot.ends_at)}</strong>
                      {!slot.booking_status && editingId !== slot.id && (
                        <span className="flex gap-1">
                          <button type="button" onClick={() => setEditingId(slot.id)} className="rounded-full px-3 py-1 text-xs font-bold text-sky-800 hover:bg-white">Ubah</button>
                          <button type="button" onClick={() => onCloseSlot(slot.id)} className="rounded-full px-3 py-1 text-xs font-bold text-rose-700 hover:bg-rose-50">Tutup slot</button>
                        </span>
                      )}
                    </div>
                    <SlotKindBadge slot={slot} />
                    <p className="mt-1 text-xs">
                      {slot.booking_status
                        ? `${booked?.patient_name ?? 'Pasien'} — ${formatAppointmentStatus(slot.booking_status)}`
                        : 'Belum dipesan'}
                    </p>
                    {editingId === slot.id && (
                      <DoctorSlotEditForm
                        slot={slot}
                        busy={busy}
                        onCancel={() => setEditingId(null)}
                        onSave={async (payload) => {
                          if (await onUpdateSlot(slot.id, payload)) setEditingId(null);
                        }}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <DoctorSlotForm form={form} busy={busy} onSubmit={onSubmit} />
        </div>
      </div>
    </div>
  );
}
