'use client';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  listMeasurementRecords,
  type MeasurementRecordDto,
} from '@/composition/measurements';
import { getJourneyTabDisplayName } from '@/domain/entities/clinical-journey';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';

function formatResultSnippet(row: MeasurementRecordDto): string {
  const r = row.result ?? {};
  switch (row.instrument_id) {
    case 'blood_pressure_log':
      return `${r.systolic_mmhg ?? '-'}/${r.diastolic_mmhg ?? '-'} mmHg`;
    case 'glucose_log':
      return r.context === 'hba1c'
        ? `HbA1c ${r.hba1c_pct ?? '-'}%`
        : `${r.glucose_mg_dl ?? '-'} mg/dL (${r.context ?? '-'})`;
    case 'anthropometry':
      return `IMT ${r.bmi ?? '-'} kg/m²${r.waist_cm ? `, LP ${r.waist_cm} cm` : ''}`;
    case 'fetal_movement':
      return `${r.kick_count ?? '-'} gerakan dalam ${Math.round(Number(r.duration_seconds ?? 0) / 60)} mnt`;
    case 'visual_acuity':
      return `Kanan ${r.right_snellen ?? '-'}, Kiri ${r.left_snellen ?? '-'}`;
    case 'hearing_screening':
      return `Kanan ${Array.isArray(r.right_heard_hz) ? r.right_heard_hz.length : '-'}/7, Kiri ${Array.isArray(r.left_heard_hz) ? r.left_heard_hz.length : '-'}/7 Hz`;
    case 'digits_in_noise':
      return `Skor ${r.indicative_score_0_100 ?? '-'}/100 (${r.band ?? '-'})`;
    case 'cognitive_screening':
      return `Tugas ${r.task ?? '-'}`;
    default:
      return Object.entries(r)
        .slice(0, 3)
        .map(([k, v]) => `${k}: ${String(v)}`)
        .join(' · ') || 'Tercatat';
  }
}

export function EarlyDetectionSummaryScreen() {
  const [records, setRecords] = useState<MeasurementRecordDto[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    listMeasurementRecords(undefined, 50)
      .then((rows) => {
        if (active) setRecords(rows);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-navy-800">Ringkasan Deteksi Dini & Cetak Dokter</h1>
          <p className="text-sm text-text-muted">
            Linimasa terpadu seluruh catatan pengukuran mandiri Anda (non-diagnostik) siap dicetak atau disimpan sebagai PDF.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
          >
            Cetak / Simpan PDF
          </button>
          <Link href="/app/deteksi-dini" className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy-800">
            Kembali
          </Link>
        </div>
      </div>

      <FrostedGlassCard className="p-6">
        <div className="mb-4 border-b border-slate-200 pb-3">
          <h2 className="text-lg font-bold text-navy-800">Laporan Ringkasan Pengukuran Mandiri — BantuSehat</h2>
          <p className="text-xs text-text-muted">
            Catatan indikatif mandiri, bukan diagnosis klinis. Harap diverifikasi ulang oleh tenaga kesehatan.
          </p>
        </div>

        {loading ? (
          <LoadingSkeleton variant="list" label="Memuat riwayat pengukuran" />
        ) : records.length === 0 ? (
          <p className="text-sm text-text-muted">
            Belum ada catatan pengukuran tersimpan pada akun ini.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-text-muted">
                  <th className="py-2 pr-4">Tanggal</th>
                  <th className="py-2 pr-4">Instrumen</th>
                  <th className="py-2 pr-4">Ringkasan Hasil</th>
                  <th className="py-2">Mutu</th>
                </tr>
              </thead>
              <tbody>
                {records.map((row) => (
                  <tr key={row.id} className="border-b border-slate-100">
                    <td className="py-2.5 pr-4 whitespace-nowrap text-xs text-text-muted">
                      {new Date(row.measured_at).toLocaleString('id-ID')}
                    </td>
                    <td className="py-2.5 pr-4 font-semibold text-navy-800">
                      {getJourneyTabDisplayName(row.instrument_id)}
                    </td>
                    <td className="py-2.5 pr-4">{formatResultSnippet(row)}</td>
                    <td className="py-2.5 text-xs uppercase text-text-muted">{row.quality_status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </FrostedGlassCard>
    </main>
  );
}
