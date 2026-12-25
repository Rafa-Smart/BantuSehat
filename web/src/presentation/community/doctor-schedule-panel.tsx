'use client';

import Link from 'next/link';
import { useCallback, useMemo, useState } from 'react';
import { buildSlotMarks, groupByDay } from '@/domain/community/schedule-calendar';
import { CalendarLegend, ScheduleCalendar } from './schedule-calendar';
import { DoctorDayDialog } from './doctor-day-dialog';
import { DoctorUpcomingSlots } from './doctor-upcoming-slots';
import type { DoctorDashboardState } from './use-doctor-dashboard';

/** Kalender jadwal dokter: klik tanggal membuka popup pengelolaan jadwal untuk hari tersebut. */
export function DoctorSchedulePanel({ dash }: { dash: DoctorDashboardState }) {
  const { addSlots, slotForm, busy, slots, closeSlot, updateSlot, appointments, slotFeedback, clearSlotFeedback } = dash;
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const marks = useMemo(() => buildSlotMarks(slots), [slots]);
  const slotsByDay = useMemo(() => groupByDay(slots, (slot) => slot.starts_at), [slots]);

  const openDay = useCallback((day: string) => {
    slotForm.setDay(day);
    clearSlotFeedback();
    setSelectedDay(day);
  }, [slotForm, clearSlotFeedback]);
  const closeDay = useCallback(() => setSelectedDay(null), []);

  return (
    <>
      <div className="mx-auto grid w-full max-w-6xl items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <section className="w-full rounded-[28px] bg-white p-5 sm:p-8">
        <h2 className="text-lg font-bold text-navy-900">Pilih tanggal</h2>
        <p className="mb-5 mt-1 text-xs text-text-muted">
          Chat tidak perlu jadwal. Kalender ini untuk video call dan janji tatap muka.
        </p>
        <ScheduleCalendar mode="doctor" marks={marks} selectedDay={selectedDay} onSelectDay={openDay} />
        <CalendarLegend tones={['open', 'pending', 'confirmed']} />
        <p className="mt-6 text-center text-xs text-text-muted">
          Ingin melihat percakapan dengan pasien?{' '}
          <Link href="/app/chats" className="font-bold text-sky-700 underline">Buka Chats</Link>
        </p>
      </section>
      <DoctorUpcomingSlots slots={slots} onSelectDay={openDay} />
      </div>

      {selectedDay && (
        <DoctorDayDialog
          dayKey={selectedDay}
          daySlots={slotsByDay.get(selectedDay) ?? []}
          appointments={appointments}
          form={slotForm}
          busy={busy}
          feedback={slotFeedback}
          onClose={closeDay}
          onSubmit={addSlots}
          onCloseSlot={(id) => void closeSlot(id)}
          onUpdateSlot={updateSlot}
        />
      )}
    </>
  );
}
