'use client';

import type { MeasurementRecordDto } from '@/composition/measurements';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';

interface Props {
  history: MeasurementRecordDto[] | null;
  historyError: string | null;
  loadHistory: () => Promise<void>;
  handleDeleteHistory: (recordId: string) => Promise<void>;
}

const heardCount = (value: unknown) => (Array.isArray(value) ? value.length : 0);

export function HearingHistoryCard({ history, historyError, loadHistory, handleDeleteHistory }: Props) {
  return (
    <FrostedGlassCard padding="p-5" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-navy-800">Riwayat Tes Nada</h2>
        <button type="button" onClick={() => void loadHistory()} className="text-xs font-semibold text-sky-700 hover:underline">
          Muat ulang
        </button>
      </div>
      {historyError ? <p className="text-xs text-rose-600">{historyError}</p> : null}
      {history == null ? (
        <LoadingSkeleton variant="list" count={2} label="Memuat riwayat tes nada" />
      ) : history.length === 0 ? (
        <p className="text-xs text-text-muted">Belum ada riwayat tes nada.</p>
      ) : (
        <ul className="divide-y divide-slate-200/70">
          {history.slice(0, 5).map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
              <div>
                <p className="text-sm font-medium text-navy-800">
                  Kanan {heardCount(item.result.right_heard_hz)}/7 nada · Kiri {heardCount(item.result.left_heard_hz)}/7 nada
                </p>
                <p className="text-xs text-text-muted">{item.measured_at.slice(0, 16).replace('T', ' ')}</p>
              </div>
              <button type="button" onClick={() => void handleDeleteHistory(item.id)} className="text-xs font-semibold text-rose-600 hover:underline">
                Hapus
              </button>
            </li>
          ))}
        </ul>
      )}
    </FrostedGlassCard>
  );
}
