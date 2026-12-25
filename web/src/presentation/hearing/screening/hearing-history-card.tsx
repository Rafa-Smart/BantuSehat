'use client';

import type { MeasurementRecordDto } from '@/composition/measurements';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';

interface Props {
  history: MeasurementRecordDto[] | null;
  dinHistory: MeasurementRecordDto[];
  tinnitusHistory: MeasurementRecordDto[];
  historyError: string | null;
  loadHistory: () => Promise<void>;
  handleDeleteHistory: (recordId: string) => Promise<void>;
}

export function HearingHistoryCard({
  history,
  dinHistory,
  tinnitusHistory,
  historyError,
  loadHistory,
  handleDeleteHistory,
}: Props) {
  return (
    <FrostedGlassCard padding="p-5" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-navy-800">Riwayat Tes Pendengaran</h2>
        <button
          type="button"
          onClick={() => void loadHistory()}
          className="text-xs font-semibold text-sky-700 hover:underline"
        >
          Muat ulang
        </button>
      </div>
      {historyError ? <p className="text-xs text-rose-600">{historyError}</p> : null}
      {history == null ? (
        <LoadingSkeleton variant="list" count={2} label="Memuat riwayat tes pendengaran" />
      ) : history.length === 0 && dinHistory.length === 0 && tinnitusHistory.length === 0 ? (
        <p className="text-xs text-text-muted">Belum ada riwayat tes pendengaran.</p>
      ) : (
        <ul className="divide-y divide-slate-200/70">
          {history.slice(0, 4).map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 py-2">
              <div>
                <p className="text-sm font-medium text-navy-800">
                  Tes Nada · Kanan:{' '}
                  {Array.isArray(item.result.right_heard_hz)
                    ? item.result.right_heard_hz.length
                    : 0}
                  /7 · Kiri:{' '}
                  {Array.isArray(item.result.left_heard_hz)
                    ? item.result.left_heard_hz.length
                    : 0}
                  /7 frekuensi
                </p>
                <p className="text-xs text-text-muted">
                  {item.measured_at.slice(0, 16).replace('T', ' ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleDeleteHistory(item.id)}
                className="text-xs text-rose-600 hover:underline"
              >
                Hapus
              </button>
            </li>
          ))}
          {dinHistory.slice(0, 4).map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 py-2">
              <div>
                <p className="text-sm font-medium text-navy-800">
                  Angka dalam Bising · Skor {String(item.result.indicative_score_0_100 ?? '-')}/100 ·
                  SRT {String(item.result.srt_rel_db ?? '-')} dB rel
                </p>
                <p className="text-xs text-text-muted">
                  {item.measured_at.slice(0, 16).replace('T', ' ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleDeleteHistory(item.id)}
                className="text-xs text-rose-600 hover:underline"
              >
                Hapus
              </button>
            </li>
          ))}
          {tinnitusHistory.slice(0, 4).map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 py-2">
              <div>
                <p className="text-sm font-medium text-navy-800">
                  {item.result.has_tinnitus === true
                    ? `Telinga Berdenging · ${String(item.result.matched_hz ?? '-')} Hz · Skor ${String(item.result.thi_score ?? '-')}/100`
                    : 'Telinga Berdenging · Tidak ada keluhan'}
                </p>
                <p className="text-xs text-text-muted">
                  {item.measured_at.slice(0, 16).replace('T', ' ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleDeleteHistory(item.id)}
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
