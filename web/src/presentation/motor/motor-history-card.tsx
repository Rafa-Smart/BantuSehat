'use client';

import type { MeasurementRecordDto } from '@/composition/measurements';
import { describeMotorHistoryItem } from '@/domain/services/motor-screening-records';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';

export function MotorHistoryCard({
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
        <h2 className="text-base font-bold text-navy-800">Riwayat Skrining Motorik</h2>
        <button
          type="button"
          onClick={onReload}
          className="text-xs font-semibold text-sky-700 hover:underline"
        >
          Muat riwayat
        </button>
      </div>
      <p className="text-xs text-text-muted">
        Pengukuran sensor Romberg dilakukan di Android. Riwayat Romberg yang tersimpan ke akun dapat dilihat di sini.
      </p>
      {historyError ? <p className="text-xs text-rose-600">{historyError}</p> : null}
      {history == null ? (
        <LoadingSkeleton variant="list" count={2} label="Memuat riwayat skrining motorik" />
      ) : history.length === 0 ? (
        <p className="text-xs text-text-muted">Belum ada riwayat skrining motorik.</p>
      ) : (
        <ul className="divide-y divide-slate-200/70">
          {history.slice(0, 6).map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 py-2">
              <div>
                <p className="text-sm font-medium text-navy-800">{describeMotorHistoryItem(item)}</p>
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
          ))}
        </ul>
      )}
    </FrostedGlassCard>
  );
}
