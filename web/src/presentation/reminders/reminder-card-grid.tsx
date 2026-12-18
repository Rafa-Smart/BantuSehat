'use client';

import { UiGlyph } from '../components/ui-glyph';
import type { PatientReminder } from '@/domain/entities/reminder';

interface ReminderCardGridProps {
  filteredReminders: PatientReminder[];
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}

export function ReminderCardGrid({ filteredReminders, onToggle, onDelete }: ReminderCardGridProps) {
  return (
    <>
      {filteredReminders.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredReminders.map((rem) => {
            const isMed = rem.type === 'medication';
            return (
              <div
                key={rem.id}
                className={`p-5 rounded-2xl border transition shadow-xs flex flex-col justify-between gap-4 ${
                  rem.enabled
                    ? 'bg-surface-pure border-sky-200'
                    : 'bg-slate-50/70 border-slate-200 opacity-60'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center gap-2">
                      <UiGlyph name={isMed ? 'medicine' : 'bandage'} size={18} />
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider ${
                          isMed
                            ? 'bg-sky-50 text-sky-700 border border-sky-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        {isMed ? 'Obat Rutin' : 'Rawat Luka'}
                      </span>
                    </div>

                    {/* Toggle Active Switch */}
                    <label className="inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rem.enabled}
                        onChange={() => onToggle(rem.id)}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-sky-600 relative" />
                    </label>
                  </div>

                  <h3 className="text-base font-bold text-navy-900 leading-snug">
                    {rem.title}
                  </h3>

                  {rem.instructions && (
                    <p className="text-xs text-text-muted mt-1 leading-relaxed">
                      {rem.instructions}
                    </p>
                  )}

                  {/* Scheduled Times */}
                  <div className="flex flex-wrap items-center gap-1.5 mt-3">
                    <span className="text-[11px] font-medium text-text-muted">Waktu:</span>
                    {rem.times.map((t, tIdx) => (
                      <span
                        key={tIdx}
                        className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-slate-100 text-navy-900 border border-slate-200"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Actions */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onDelete(rem.id)}
                    className="shrink-0 whitespace-nowrap text-xs text-rose-600 hover:text-rose-800 font-semibold p-1"
                  >
                    Hapus
                  </button>

                  <span className="text-xs text-slate-600">Catat tiap jadwal pada daftar hari ini</span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-12 text-center bg-surface-pure border border-sky-200 rounded-3xl shadow-xs">
          <UiGlyph name="calendar" size={30} className="mx-auto text-sky-700" />
          <h3 className="text-sm font-bold text-navy-900 mt-2">
            Belum ada pengingat pada kategori ini
          </h3>
          <p className="text-xs text-text-muted mt-1">
            Jadwalkan pengingat minum obat atau perawatan luka agar terapi berjalan teratur.
          </p>
        </div>
      )}
    </>
  );
}
