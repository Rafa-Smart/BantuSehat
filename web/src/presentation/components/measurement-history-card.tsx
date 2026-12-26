'use client';

import { useEffect, useState } from 'react';
import {
  deleteMeasurementRecord,
  listMeasurementRecords,
  type MeasurementRecordDto,
} from '@/composition/measurements';
import { FrostedGlassCard } from './frosted-glass-card';
import { LoadingSkeleton } from './loading-skeleton';

export interface MeasurementHistoryCardProps {
  /** Alat ukur yang riwayatnya ditampilkan (mis. `amsler_grid`). */
  instrumentId: string;
  title: string;
  /** Berubah setiap kali ada hasil baru tersimpan, supaya daftar dimuat ulang. */
  refreshKey?: unknown;
  limit?: number;
}

function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 16).replace('T', ' ');
  const day = date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  const time = date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  return `${day}, ${time}`;
}

function describe(item: MeasurementRecordDto): string {
  return item.interpretation?.result || item.interpretation?.title || 'Hasil tersimpan';
}

/** Riwayat satu tes: tiap hasil yang selesai dikerjakan masuk otomatis, mengulang tes menambah satu baris baru. */
export function MeasurementHistoryCard({ instrumentId, title, refreshKey, limit = 10 }: MeasurementHistoryCardProps) {
  const [rows, setRows] = useState<MeasurementRecordDto[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    listMeasurementRecords(instrumentId, limit)
      .then((data) => {
        if (cancelled) return;
        setRows(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Gagal memuat riwayat.');
      });
    return () => {
      cancelled = true;
    };
  }, [instrumentId, limit, refreshKey, tick]);

  async function remove(id: string) {
    try {
      await deleteMeasurementRecord(id);
      setRows((prev) => (prev ? prev.filter((r) => r.id !== id) : prev));
    } catch {
      setError('Gagal menghapus riwayat.');
    }
  }

  return (
    <FrostedGlassCard padding="p-5" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-navy-800">{title}</h2>
        <button type="button" onClick={() => setTick((n) => n + 1)} className="min-h-10 px-2 text-sm font-semibold text-sky-700 hover:underline">
          Muat ulang
        </button>
      </div>
      {error ? <p role="alert" className="text-sm text-rose-600">{error}</p> : null}
      {rows == null ? (
        <LoadingSkeleton variant="list" count={2} label="Memuat riwayat" />
      ) : rows.length === 0 ? (
        <p className="text-sm text-text-muted">Belum ada riwayat. Hasil tes yang selesai akan masuk di sini otomatis.</p>
      ) : (
        <ul className="divide-y divide-slate-200/70">
          {rows.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-base font-semibold text-navy-800">{describe(item)}</p>
                <p className="text-sm text-text-muted">{formatWhen(item.measured_at)}</p>
              </div>
              <button type="button" onClick={() => void remove(item.id)} className="min-h-10 px-2 text-sm font-semibold text-rose-600 hover:underline">
                Hapus
              </button>
            </li>
          ))}
        </ul>
      )}
    </FrostedGlassCard>
  );
}
