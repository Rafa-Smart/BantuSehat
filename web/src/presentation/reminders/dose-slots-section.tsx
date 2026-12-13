'use client';

import type { PatientReminder, todayDoseSlots } from '@/domain/entities/reminder';

type DoseSlots = ReturnType<typeof todayDoseSlots>;

interface DoseSlotsSectionProps {
  doseSlots: DoseSlots;
  onMarkTaken: (reminder: PatientReminder, time: string) => Promise<void>;
  onCorrect: (reminder: PatientReminder, time: string) => Promise<void>;
}

export function DoseSlotsSection({ doseSlots, onMarkTaken, onCorrect }: DoseSlotsSectionProps) {
  return (
    <section className="rounded-2xl border border-sky-200 bg-white p-4" aria-label="Dosis hari ini">
      <h2 className="text-sm font-bold text-navy-900">Obat dan perawatan hari ini</h2>
      <p className="text-xs text-slate-600">{doseSlots.filter((slot) => slot.status === 'taken').length} dari {doseSlots.length} jadwal dikonfirmasi</p>
      <div className="mt-3 space-y-2">
        {doseSlots.map(({ reminder, time, status }) => (
          <div key={`${reminder.id}-${time}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs">
            <div><strong>{time} · {reminder.title}</strong><p>{reminder.instructions || 'Ikuti instruksi tenaga kesehatan.'}</p><p>{status === 'taken' ? 'Sudah dilakukan' : status === 'overdue' ? 'Belum dikonfirmasi · lewat 2 jam' : status === 'due' ? 'Belum dikonfirmasi' : 'Akan datang'}</p></div>
            {status !== 'taken' ? <button type="button" onClick={() => void onMarkTaken(reminder, time)} className="rounded-lg bg-emerald-600 px-3 py-2 font-bold text-white">{reminder.type === 'medication' ? 'Sudah diminum' : 'Sudah selesai'}</button> : <button type="button" onClick={() => void onCorrect(reminder, time)} className="rounded-lg border border-slate-300 px-3 py-2 font-bold text-slate-700">Koreksi</button>}
          </div>
        ))}
      </div>
    </section>
  );
}
