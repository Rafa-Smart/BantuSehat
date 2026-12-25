import { formatAppointmentStatus } from '@/domain/community/appointment-schedule';
import { formatClock, formatDayHeading, slotKindLabel, toDayKey } from '@/domain/community/schedule-calendar';
import type { DoctorSlot } from '@/domain/entities/community';

const MAX_SHOWN = 12;

interface DoctorUpcomingSlotsProps {
  slots: DoctorSlot[];
  onSelectDay: (day: string) => void;
}

/** Ringkasan jadwal mendatang di sisi kalender: hasil pembuatan jadwal langsung terlihat. */
export function DoctorUpcomingSlots({ slots, onSelectDay }: DoctorUpcomingSlotsProps) {
  const shown = slots.slice(0, MAX_SHOWN);
  return (
    <aside aria-label="Jadwal mendatang" className="rounded-[28px] bg-white p-5 sm:p-6">
      <h2 className="text-lg font-bold text-navy-900">Jadwal mendatang</h2>
      <p className="mb-4 mt-1 text-xs text-text-muted">{slots.length} jadwal terbuka. Ketuk untuk mengelola.</p>
      {shown.length === 0 ? (
        <p className="rounded-xl bg-sky-50 p-4 text-sm text-text-muted">Belum ada jadwal. Pilih tanggal di kalender untuk menambah.</p>
      ) : (
        <ul className="space-y-2">
          {shown.map((slot) => (
            <li key={slot.id}>
              <button
                type="button"
                onClick={() => onSelectDay(toDayKey(new Date(slot.starts_at)))}
                className="w-full rounded-xl border-l-4 border-sky-300 bg-sky-50 p-3 text-left text-sm text-navy-800 hover:bg-sky-100"
              >
                <strong>{formatDayHeading(toDayKey(new Date(slot.starts_at)))}</strong>
                <span className="mt-0.5 block text-xs">
                  {formatClock(slot.starts_at)}–{formatClock(slot.ends_at)} · {slotKindLabel(slot.kind)} ·{' '}
                  {slot.booking_status ? formatAppointmentStatus(slot.booking_status) : 'Belum dipesan'}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {slots.length > MAX_SHOWN && <p className="mt-3 text-xs text-text-muted">+{slots.length - MAX_SHOWN} jadwal lainnya di kalender.</p>}
    </aside>
  );
}
