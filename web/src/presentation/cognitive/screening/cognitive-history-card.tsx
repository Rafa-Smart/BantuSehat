'use client';

import type { MeasurementRecordDto } from '@/composition/measurements';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';

export function CognitiveHistoryCard({
  history,
  historyError,
  onReload,
  onDelete,
}: {
  history: MeasurementRecordDto[] | null;
  historyError: string | null;
  onReload: () => void;
  onDelete: (id: string) => void;
}) {
  return (
    <FrostedGlassCard padding="p-5" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-navy-800">Riwayat Tugas Kognitif</h2>
        <button
          type="button"
          onClick={onReload}
          className="text-xs font-semibold text-sky-700 hover:underline"
        >
          Muat riwayat
        </button>
      </div>
      {historyError ? <p className="text-xs text-rose-600">{historyError}</p> : null}
      {history == null ? (
        <LoadingSkeleton variant="list" count={2} label="Memuat riwayat tugas kognitif" />
      ) : history.length === 0 ? (
        <p className="text-xs text-text-muted">Belum ada riwayat tugas kognitif.</p>
      ) : (
        <ul className="divide-y divide-slate-200/70">
          {history.slice(0, 5).map((item) => {
            const r = item.result;
            const task = String(r.task ?? 'kognitif');
            let label = `Tugas: ${task}`;
            if (task === 'reaction') {
              label = `Reaksi · Median ${String(r.median_ms ?? '-')} ms`;
            } else if (task === 'trail' || task === 'tmt_a') {
              label = `TMT-A · ${(Number(r.completion_ms ?? 0) / 1000).toFixed(1)} dtk (${String(r.errors ?? 0)} salah)`;
            } else if (task === 'tmt_b') {
              label = `TMT-B · ${(Number(r.completion_ms ?? 0) / 1000).toFixed(1)} dtk (${String(r.errors ?? 0)} salah)`;
            } else if (task === 'recall') {
              label = `Memori 5 Kata · ${String(r.words_recalled ?? '-')}/${String(r.words_total ?? 5)}`;
            } else if (task === 'stroop') {
              label = `Stroop · Interferensi ${String(r.interference_ms ?? '-')} ms (${String(r.accuracy_pct ?? '-')}%)`;
            } else if (task === 'digit_span') {
              label = `Digit Span · Maju ${String(r.max_forward ?? '-')}, Mundur ${String(r.max_backward ?? '-')}`;
            } else if (task === 'sdmt') {
              label = `SDMT · ${String(r.correct_count ?? '-')} benar (${String(r.accuracy_pct ?? '-')}%)`;
            } else if (task === 'clock_drawing') {
              label = `Gambar Jam · Skor rubrik ${String(r.rubric_score ?? '-')}/5`;
            }
            return (
            <li key={item.id} className="flex items-center justify-between gap-3 py-2">
              <div>
                <p className="text-sm font-medium text-navy-800">
                  {label}
                </p>
                <p className="text-xs text-text-muted">
                  {item.measured_at.slice(0, 16).replace('T', ' ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onDelete(item.id)}
                className="text-xs text-rose-600 hover:underline"
              >
                Hapus
              </button>
            </li>
            );
          })}
        </ul>
      )}
    </FrostedGlassCard>
  );
}
