'use client';

import { useMemo, useState } from 'react';
import { buildSlotMarks, groupByDay } from '@/domain/community/schedule-calendar';
import { CalendarLegend, DayHeading, ScheduleCalendar } from './schedule-calendar';
import { SlotKindBadge } from './slot-badge';
import type { CommunityScreenState } from './use-community-screen';

const timeOf = (iso: string) =>
  new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

export function CommunityBookingCard({ screen }: { screen: CommunityScreenState }) {
  const {
    selectedDoctor, slots, selectedSlot, setSelectedSlot, bookingNote, setBookingNote, bookingBusy, book,
  } = screen.rail;
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const marks = useMemo(() => buildSlotMarks(slots), [slots]);
  const daySlots = useMemo(
    () => (selectedDay ? groupByDay(slots, (slot) => slot.starts_at).get(selectedDay) ?? [] : []),
    [slots, selectedDay],
  );
  if (!selectedDoctor) return null;

  return (
        <div className="rounded-[28px] border border-sky-100 bg-white p-5">
          <h3 className="font-bold text-navy-900">Jadwal {selectedDoctor.display_name}</h3>
          <p className="mt-1 text-sm text-text-muted">{selectedDoctor.bio}</p>
          <div className="mt-4">
            {slots.length === 0 ? (
              <p className="text-sm text-text-muted">Belum ada jadwal tersedia.</p>
            ) : (
              <>
                <ScheduleCalendar marks={marks} selectedDay={selectedDay} onSelectDay={setSelectedDay} />
                <CalendarLegend tones={['open']} />
              </>
            )}
          </div>
          {selectedDay && (
            <div className="space-y-2" aria-live="polite">
              <DayHeading dayKey={selectedDay} count={daySlots.length} />
              {daySlots.length === 0 && (
                <p className="text-sm text-text-muted">Tidak ada jadwal tersedia di tanggal ini.</p>
              )}
              {daySlots.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setSelectedSlot(slot)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl p-3 text-left text-sm font-semibold ${
                    selectedSlot?.id === slot.id ? 'bg-navy-900 text-white' : 'bg-sky-50 text-navy-800 hover:bg-sky-100'
                  }`}
                >
                  <span>
                    {timeOf(slot.starts_at)}–{timeOf(slot.ends_at)}
                    <span className={selectedSlot?.id === slot.id ? 'block text-sky-100' : 'block'}>
                      <SlotKindBadge slot={slot} />
                    </span>
                  </span>
                  <span>{selectedSlot?.id === slot.id ? 'Dipilih' : 'Pilih'}</span>
                </button>
              ))}
            </div>
          )}
          {selectedSlot && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void book(selectedSlot);
              }}
              className="mt-4 space-y-3 border-t border-sky-100 pt-4"
            >
              <label className="block text-xs font-bold text-navy-900">
                Keluhan atau topik konsultasi (opsional)
                <textarea
                  rows={2}
                  maxLength={500}
                  value={bookingNote}
                  onChange={(event) => setBookingNote(event.target.value)}
                  placeholder="Contoh: Demam 2 hari disertai pusing dan batuk ringan…"
                  className="mt-1.5 w-full rounded-xl border border-sky-200 bg-sky-50/40 p-2.5 text-sm font-normal text-navy-900 outline-none focus:border-sky-500"
                />
              </label>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={bookingBusy}
                  className="flex-1 rounded-full bg-navy-900 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50"
                >
                  {bookingBusy ? 'Mengirim…' : 'Kirim Permintaan'}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedSlot(null)}
                  className="rounded-full border border-sky-200 px-4 py-2.5 text-xs font-bold text-navy-900"
                >
                  Batal
                </button>
              </div>
            </form>
          )}
        </div>
  );
}
