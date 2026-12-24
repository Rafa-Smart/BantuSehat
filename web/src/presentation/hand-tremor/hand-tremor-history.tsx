'use client';

import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import { useRouter } from 'next/navigation';

import { workspacePrimaryAction } from '../workspace/workspace-page-header';
import { ClinicalDetailPage } from '../clinical-detail/clinical-detail-page';

import { useCallback, useEffect, useState } from 'react';
import {
  deleteMeasurementRecord,
  listMeasurementRecords,
  type MeasurementRecordDto,
} from '@/composition/measurements';
import { readActiveJourney, writeActiveJourney } from '@/composition/journey';
import { buildEarlyDetectionChatHandoff, writeScanChatHandoff } from '@/composition/scanner';
import { upsertEarlyDetectionJourney } from '@/domain/entities/clinical-journey';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { AndroidFeatureLockBanner } from '@/presentation/components/android-feature-lock-banner';
import { LockedFeatureTrigger } from '@/presentation/components/locked-feature-trigger';
import { writeChatResultContext } from '@/composition/chat';

function HandTremorRecordCard({ record, onConsult, onRemove }: { record: MeasurementRecordDto; onConsult: (record: MeasurementRecordDto, summaryLine: string, statusBadge: string) => void; onRemove: (id: string) => void }) {
  const rms = typeof record.result.rms_acceleration_m_s2 === 'number' ? record.result.rms_acceleration_m_s2.toFixed(3) : '—';
  const freq = typeof record.result.dominant_frequency_hz === 'number' ? record.result.dominant_frequency_hz.toFixed(1) : '—';
  const bandPct = typeof record.result.band_power_4_12_ratio === 'number' ? `${Math.round(record.result.band_power_4_12_ratio * 100)}%` : null;
  const gyroRms = typeof record.result.gyro_rms_rad_s === 'number' ? `${record.result.gyro_rms_rad_s.toFixed(2)} rad/s` : null;
  const posture = typeof record.result.posture === 'string' ? record.result.posture : 'tes awal';
  const handSide = typeof record.result.hand_side === 'string' ? (record.result.hand_side === 'right' ? 'Tangan Kanan' : 'Tangan Kiri') : null;
  const summaryLine = `Getaran Tangan (${handSide ?? 'tangan'}, ${posture}): Puncak ${freq} Hz, RMS ${rms} m/s²${bandPct ? `, Pita 4–12 Hz ${bandPct}` : ''}`;
  const statusBadge = typeof record.result.band_power_4_12_ratio === 'number' && typeof record.result.rms_acceleration_m_s2 === 'number' && record.result.band_power_4_12_ratio >= 0.55 && record.result.rms_acceleration_m_s2 >= 0.35 ? 'Perlu Pemantauan' : 'Dalam Batas Wajar';

  return (
    <FrostedGlassCard padding="p-4 sm:p-5" className="flex flex-wrap items-center justify-between gap-4">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-bold text-navy-800">{new Date(record.measured_at).toLocaleString('id-ID')}</p>
          <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-navy-800">{posture}</span>
          {handSide && <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-text-muted">{handSide}</span>}
        </div>
        <p className="text-sm text-text-body">
          Puncak {freq} Hz · RMS {rms} m/s²
          {bandPct ? ` · Pita 4–12 Hz: ${bandPct}` : ''}
          {gyroRms ? ` · Gyro ${gyroRms}` : ''}
        </p>
        <p className="text-xs text-text-muted">{String(record.result.sample_count ?? '—')} sampel · perkiraan awal, bukan penilaian klinis</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => onConsult(record, summaryLine, statusBadge)} className="rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-700">Konsultasikan ke Chat AI</button>
        <button type="button" onClick={() => onRemove(record.id)} className="rounded-lg border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50">Hapus catatan</button>
      </div>
    </FrostedGlassCard>
  );
}

export function HandTremorHistory() {
  const router = useRouter();
  const [records, setRecords] = useState<MeasurementRecordDto[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadHistory = useCallback(async () => {
    setLoading(true); setMessage(null);
    try {
      const items = await listMeasurementRecords('hand_tremor', 30);
      setRecords(items);
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Riwayat tidak dapat dimuat.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadHistory(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadHistory]);

  const removeRecord = async (id: string) => {
    try {
      const ok = await deleteMeasurementRecord(id);
      if (!ok) throw new Error();
      setRecords((items) => (items ?? []).filter((record) => record.id !== id));
    } catch {
      setMessage('Catatan belum dapat dihapus. Coba lagi.');
    }
  };

  const handleConsultAi = (record: MeasurementRecordDto, summaryLine: string, statusBadge: string) => {
    const currentJourney = readActiveJourney();
    const nextJourney = upsertEarlyDetectionJourney(currentJourney, { tab: 'hand_tremor', recordIds: [record.id], highlight: summaryLine.slice(0, 280) });
    writeActiveJourney(nextJourney);
    writeScanChatHandoff(buildEarlyDetectionChatHandoff({ instrumentLabel: 'Getaran Tangan', summary: summaryLine, status: statusBadge, reliability: 'Tes Awal', measurementId: record.id }));
    writeChatResultContext({ title: 'Getaran Tangan', sources: { measurementRecordIds: [record.id] } });
    router.push('/app/chat');
  };

  return (
    <ClinicalDetailPage
      evidenceTopic="handTremor"
      title="Riwayat Getaran Tangan"
      eyebrow="Sensor gerak ponsel Android · perkiraan awal"
      description="Lihat ringkasan getaran tangan yang direkam lewat aplikasi Android BantuSehat. Ini perkiraan awal, bukan diagnosis medis."
      actions={
        <button type="button" onClick={() => void loadHistory()} disabled={loading} className={workspacePrimaryAction}>
          {loading ? <><BusySkeleton /> Memuat riwayat…</> : 'Muat riwayat'}
        </button>
      }
    >
      {message && <p role="alert" className="text-sm text-rose-700">{message}</p>}

      {records ? (
        records.length === 0 ? (
          <FrostedGlassCard padding="p-5"><p className="text-sm text-text-muted">Belum ada riwayat getaran tangan.</p></FrostedGlassCard>
        ) : (
          records.map((record) => <HandTremorRecordCard key={record.id} record={record} onConsult={handleConsultAi} onRemove={(id) => void removeRecord(id)} />)
        )
      ) : null}

      <AndroidFeatureLockBanner variant="locked" title="Rekam Getaran Tangan Khusus di Aplikasi Android" description="Merekam getaran tangan pada 3 posisi (Istirahat, Menahan, Bergerak) memerlukan sensor gerak langsung di ponsel Android. Pasang aplikasi BantuSehat untuk merekam, lalu lihat riwayatnya di halaman ini." highlights={['Memakai sensor gerak ponsel langsung', 'Kekuatan getaran per frekuensi (1–15 Hz)', 'Riwayat otomatis tersimpan ke akun web']} manualOpenInstructions="Jika aplikasi sudah terpasang, buka BantuSehat di Android → Deteksi Dini → Gerak & Tremor → Getaran Tangan. Rekaman baru belum bisa dimulai dari web." />

      <LockedFeatureTrigger title="Rekam Getaran Tangan via Sensor HP" buttonLabel="Mulai Rekam" description="Merekam getaran tangan pada 3 posisi memakai sensor gerak ponsel, dan hanya tersedia di aplikasi Android." highlights={['Memakai sensor gerak ponsel langsung', 'Kekuatan getaran per frekuensi (1–15 Hz)']} />
    </ClinicalDetailPage>
  );
}
