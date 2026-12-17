'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { formatAppointmentStatus } from '@/domain/community/appointment-schedule';
import { buildSlotMarks, formatClock, groupByDay } from '@/domain/community/schedule-calendar';
import { DoctorSlotForm } from './doctor-slot-form';
import { CalendarLegend, DayHeading, ScheduleCalendar } from './schedule-calendar';
import { SlotKindBadge } from './slot-badge';
import type { DoctorDashboardState } from './use-doctor-dashboard';

export function DoctorSchedulePanel({ dash }: { dash: DoctorDashboardState }) {
  const { addSlots, slotForm, busy, slots, closeSlot, appointments } = dash;
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const marks = useMemo(() => buildSlotMarks(slots), [slots]);
  const dayItems = useMemo(
    () => (selectedDay ? groupByDay(slots, (slot) => slot.starts_at).get(selectedDay) ?? [] : []),
    [slots, selectedDay],
  );

  function selectDay(day: string) {
    setSelectedDay(day);
    slotForm.setDay(day);
  }

  return (
    <aside className="space-y-6">
      <section className="rounded-[28px] bg-white p-6">
        <h2 className="text-lg font-bold text-navy-900">Kalender jadwal</h2>
        <p className="mb-4 mt-1 text-xs text-text-muted">
          Chat tidak perlu jadwal. Kalender ini untuk video call dan janji tatap muka.
        </p>
        <ScheduleCalendar mode="doctor" marks={marks} selectedDay={selectedDay} onSelectDay={selectDay} />
        <CalendarLegend tones={['open', 'pending', 'confirmed']} />
        {selectedDay && (
          <div aria-live="polite" className="space-y-2">
            <DayHeading dayKey={selectedDay} count={dayItems.length} />
            {dayItems.length === 0 && <p className="text-sm text-text-muted">Belum ada jadwal di tanggal ini.</p>}
            {dayItems.map((slot) => {
              const booked = appointments.find((a) => a.id === slot.appointment_id);
              return (
                <div
                  key={slot.id}
                  className={`rounded-xl border-l-4 bg-sky-50 p-3 text-sm text-navy-800 ${
                    slot.booking_status === 'requested' ? 'border-amber-500' : slot.booking_status === 'confirmed' ? 'border-teal-600' : 'border-sky-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong>{formatClock(slot.starts_at)}–{formatClock(slot.ends_at)}</strong>
                    {!slot.booking_status && (
                      <button type="button" onClick={() => void closeSlot(slot.id)} className="font-bold text-rose-700">Tutup</button>
                    )}
                  </div>
                  <SlotKindBadge slot={slot} />
                  <p className="mt-1 text-xs">
                    {slot.booking_status
                      ? `${booked?.patient_name ?? 'Pasien'} — ${formatAppointmentStatus(slot.booking_status)}`
                      : 'Belum dipesan'}
                  </p>
                </div>
              );
            })}
          </div>
        )}
        {selectedDay ? (
          <DoctorSlotForm form={slotForm} busy={busy} onSubmit={addSlots} />
        ) : (
          <p className="mt-4 text-sm text-text-muted">Pilih tanggal di kalender untuk menambah jadwal.</p>
        )}
      </section>

      <Link href="/komunitas" className="block rounded-[28px] bg-teal-50 p-6 text-sm font-bold text-teal-800">
        Lihat komunitas dan diskusi →
      </Link>
    </aside>
  );
}
