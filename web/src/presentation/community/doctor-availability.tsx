'use client';

import { BusySkeleton, LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  buildSlotMarks,
  DAY_PERIODS,
  DAY_PERIOD_LABELS,
  formatClock,
  formatDayHeading,
  formatNextSlot,
  groupByDay,
  groupSlotsByPeriod,
  nextAvailableSlots,
  slotDurationMinutes,
  slotKindLabel,
  toDayKey,
} from '@/domain/community/schedule-calendar';
import type { DoctorSlot } from '@/domain/entities/community';
import { CalendarLegend, DayHeading, ScheduleCalendar } from './schedule-calendar';
import { SlotKindBadge } from './slot-badge';
import { CooldownDialog } from '@/presentation/security/cooldown-dialog';
import { useDoctorBooking } from './use-doctor-booking';

const NEAREST_CHIPS = 3;
const slotDay = (slot: DoctorSlot) => toDayKey(new Date(slot.starts_at));
const clockRange = (slot: DoctorSlot) => `${formatClock(slot.starts_at)}–${formatClock(slot.ends_at)}`;

interface DoctorAvailabilityProps {
  doctor: { user_id: string; display_name: string };
  /** Dipanggil setelah permintaan terkirim, mis. untuk menyegarkan daftar janji. */
  onBooked?: () => void;
}

/** Jadwal terbuka dokter untuk pasien: slot terdekat, kalender, pilih jam, ringkasan, kirim permintaan. */
export function DoctorAvailability({ doctor, onBooked }: DoctorAvailabilityProps) {
  const { slots, loading, error, selectedSlot, setSelectedSlot, note, setNote, busy, booked, book, cooldown } =
    useDoctorBooking(doctor.user_id, onBooked);
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const [now] = useState(() => new Date());

  const marks = useMemo(() => buildSlotMarks(slots), [slots]);
  const nearest = useMemo(() => nextAvailableSlots(slots, now, NEAREST_CHIPS), [slots, now]);
  const defaultDay = nearest[0] ? slotDay(nearest[0]) : null;
  const selectedDay = selectedSlot ? slotDay(selectedSlot) : (pickedDay ?? defaultDay);
  const dayPeriods = useMemo(() => {
    const daySlots = selectedDay ? (groupByDay(slots, (slot) => slot.starts_at).get(selectedDay) ?? []) : [];
    return { count: daySlots.length, groups: groupSlotsByPeriod(daySlots) };
  }, [slots, selectedDay]);

  if (loading) return <LoadingSkeleton variant="list" count={2} label="Memuat jadwal dokter" />;

  return (
    <div className="space-y-4">
      <CooldownDialog action="Terlalu cepat memesan" waitMs={cooldown.waitMs} onClose={cooldown.dismiss} />
      {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p>}
      {booked && (
        <p role="status" className="rounded-xl bg-teal-50 px-3 py-2 text-sm text-teal-900">
          Permintaan terkirim. Dokter akan meninjau jadwal Anda.{' '}
          <Link href="/app/konsultasi" className="font-bold underline">Lihat Konsultasi Saya</Link>
        </p>
      )}
      {slots.length === 0 ? (
        <p className="text-sm text-text-muted">Belum ada jadwal tersedia.</p>
      ) : (
        <>
          <div>
            <p className="mb-2 text-xs font-bold text-navy-900">Terdekat</p>
            <div className="flex flex-wrap gap-2">
              {nearest.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setSelectedSlot(slot)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-bold ${
                    selectedSlot?.id === slot.id ? 'border-navy-900 bg-navy-900 text-white' : 'border-sky-200 bg-sky-50 text-sky-900 hover:bg-sky-100'
                  }`}
                >
                  {formatNextSlot(slot.starts_at, now)}
                </button>
              ))}
            </div>
          </div>
          <ScheduleCalendar
            mode="patient"
            marks={marks}
            selectedDay={selectedDay}
            onSelectDay={(day) => {
              setPickedDay(day);
              setSelectedSlot(null);
            }}
            initialDay={defaultDay}
          />
          <CalendarLegend tones={['open']} />
          {selectedDay && (
            <div aria-live="polite" className="space-y-3">
              <DayHeading dayKey={selectedDay} count={dayPeriods.count} />
              {DAY_PERIODS.filter((period) => dayPeriods.groups[period].length > 0).map((period) => (
                <section key={period}>
                  <h4 className="mb-1.5 text-xs font-bold text-text-muted">{DAY_PERIOD_LABELS[period]}</h4>
                  <div className="space-y-2">
                    {dayPeriods.groups[period].map((slot) => {
                      const chosen = selectedSlot?.id === slot.id;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => setSelectedSlot(slot)}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl p-3 text-left text-sm font-semibold ${
                            chosen ? 'bg-navy-900 text-white' : 'bg-sky-50 text-navy-800 hover:bg-sky-100'
                          }`}
                        >
                          <span>
                            {clockRange(slot)} · {slotDurationMinutes(slot)} mnt
                            <span className={chosen ? 'block text-sky-100' : 'block'}><SlotKindBadge slot={slot} /></span>
                          </span>
                          <span>{chosen ? 'Dipilih' : 'Pilih'}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
          {selectedSlot && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void book();
              }}
              className="space-y-3 border-t border-sky-100 pt-4"
            >
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-xl bg-sky-50/60 p-3 text-sm text-navy-900">
                <dt className="col-span-2 mb-1 text-xs font-bold">Ringkasan permintaan</dt>
                <dt className="text-text-muted">Dokter</dt><dd className="font-semibold">{doctor.display_name}</dd>
                <dt className="text-text-muted">Tanggal</dt><dd className="font-semibold">{formatDayHeading(slotDay(selectedSlot))}</dd>
                <dt className="text-text-muted">Jam</dt><dd className="font-semibold">{clockRange(selectedSlot)}</dd>
                <dt className="text-text-muted">Durasi</dt><dd className="font-semibold">{slotDurationMinutes(selectedSlot)} menit</dd>
                <dt className="text-text-muted">Jenis</dt>
                <dd className="font-semibold">
                  {slotKindLabel(selectedSlot.kind)}{selectedSlot.kind === 'in_person' && selectedSlot.location ? ` · ${selectedSlot.location}` : ''}
                </dd>
              </dl>
              <label className="block text-xs font-bold text-navy-900">
                Keluhan atau topik konsultasi (opsional)
                <textarea
                  rows={2}
                  maxLength={500}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Contoh: Demam 2 hari disertai pusing dan batuk ringan…"
                  className="mt-1.5 w-full rounded-xl border border-sky-200 bg-sky-50/40 p-2.5 text-sm font-normal text-navy-900 outline-none focus:border-sky-500"
                />
              </label>
              <div className="flex gap-2">
                <button type="submit" disabled={busy} className="flex-1 rounded-full bg-navy-900 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">
                  {busy ? <><BusySkeleton /> Mengirim…</> : 'Kirim permintaan'}
                </button>
                <button type="button" onClick={() => setSelectedSlot(null)} className="rounded-full border border-sky-200 px-4 py-2.5 text-xs font-bold text-navy-900">
                  Batal
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  );
}
