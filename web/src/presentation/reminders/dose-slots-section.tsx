'use client';

import type { PatientReminder, todayDoseSlots } from '@/domain/entities/reminder';

type DoseSlots = ReturnType<typeof todayDoseSlots>;

/** "terlambat 6 jam 18 menit" dari menit keterlambatan sebenarnya. */
function formatLate(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `terlambat ${rest} menit`;
  return rest === 0 ? `terlambat ${hours} jam` : `terlambat ${hours} jam ${rest} menit`;
}

interface DoseSlotsSectionProps {
  doseSlots: DoseSlots;
  onMarkTaken: (reminder: PatientReminder, time: string) => Promise<void>;
  onMarkSkipped: (reminder: PatientReminder, time: string) => void;
  onCorrect: (reminder: PatientReminder, time: string) => Promise<void>;
}

const STATUS_TEXT: Record<string, string> = {
  taken: 'Sudah dilakukan',
  skipped: 'Dilewati',
  due: 'Belum dikonfirmasi',
  upcoming: 'Akan datang',
};

export function DoseSlotsSection({ doseSlots, onMarkTaken, onMarkSkipped, onCorrect }: DoseSlotsSectionProps) {
  return (
    <section className="rounded-2xl border border-sky-200 bg-white p-4" aria-label="Dosis hari ini">
      <h2 className="text-sm font-bold text-navy-900">Obat dan perawatan hari ini</h2>
      <p className="text-xs text-slate-600">{doseSlots.filter((slot) => slot.status === 'taken').length} dari {doseSlots.length} jadwal dikonfirmasi</p>
      <div className="mt-3 max-h-72 space-y-2 overflow-y-auto overscroll-contain pr-1">
        {doseSlots.map(({ reminder, time, status, lateMinutes }) => (
          <div key={`${reminder.id}-${time}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs">
            <div><strong>{time} · {reminder.title}</strong><p>{reminder.instructions || 'Ikuti instruksi tenaga kesehatan.'}</p><p>{status === 'overdue' ? `Belum dikonfirmasi · ${formatLate(lateMinutes)}` : STATUS_TEXT[status]}</p></div>
            {status === 'taken' ? (
              <button type="button" onClick={() => void onCorrect(reminder, time)} className="rounded-lg border border-slate-300 px-3 py-2 font-bold text-slate-700">Koreksi</button>
            ) : (
              <div className="flex gap-2">
                {status !== 'skipped' && (
                  <button type="button" onClick={() => onMarkSkipped(reminder, time)} className="rounded-lg border border-rose-300 px-3 py-2 font-bold text-rose-700">Lewati</button>
                )}
                <button type="button" disabled={status === 'upcoming'} title={status === 'upcoming' ? `Belum waktunya (${time})` : undefined} onClick={() => void onMarkTaken(reminder, time)} className="rounded-lg bg-emerald-600 px-3 py-2 font-bold text-white disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500">{status === 'upcoming' ? 'Belum waktunya' : reminder.type === 'medication' ? 'Sudah diminum' : 'Sudah selesai'}</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
