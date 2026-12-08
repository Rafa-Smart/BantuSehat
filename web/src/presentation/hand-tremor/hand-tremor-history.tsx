'use client';

import { useEffect, useState } from 'react';
import {
  deleteMeasurementRecord,
  listMeasurementRecords,
  type MeasurementRecordDto,
} from '@/data/measurements/measurement-client';
import { readActiveJourney, writeActiveJourney } from '@/data/journey/journey-storage';
import {
  buildEarlyDetectionChatHandoff,
  writeScanChatHandoff,
} from '@/data/scanner/scan-chat-handoff';
import { upsertEarlyDetectionJourney } from '@/domain/entities/clinical-journey';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { AndroidFeatureLockBanner } from '@/presentation/components/android-feature-lock-banner';
import { LockedFeatureTrigger } from '@/presentation/components/locked-feature-trigger';

export function HandTremorHistory() {
  const [records, setRecords] = useState<MeasurementRecordDto[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadHistory = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const items = await listMeasurementRecords('hand_tremor', 30);
      setRecords(items);
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Riwayat tidak dapat dimuat.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  const removeRecord = async (id: string) => {
    try {
      const ok = await deleteMeasurementRecord(id);
      if (!ok) throw new Error();
      setRecords((items) => (items ?? []).filter((record) => record.id !== id));
    } catch {
      setMessage('Catatan belum dapat dihapus. Coba lagi.');
    }
  };

  const handleConsultAi = (
    record: MeasurementRecordDto,
    summaryLine: string,
    statusBadge: string,
  ) => {
    const currentJourney = readActiveJourney();
    const nextJourney = upsertEarlyDetectionJourney(currentJourney, {
      tab: 'hand_tremor',
      recordIds: [record.id],
      highlight: summaryLine.slice(0, 280),
    });
    writeActiveJourney(nextJourney);
    writeScanChatHandoff(
      buildEarlyDetectionChatHandoff({
        instrumentLabel: 'Gerakan Tangan IMU',
        summary: summaryLine,
        status: statusBadge,
        reliability: 'Eksploratif',
        measurementId: record.id,
      }),
    );
    window.location.assign('/app/chat');
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <AndroidFeatureLockBanner
        variant="locked"
        title="Pengukuran Sensor Tremor Tangan Khusus Aplikasi Android"
        description="Perekaman sensor IMU 3 postur (Istirahat, Postural, Aksi) dengan analisis spektrum Hann DFT 1–15 Hz memerlukan akses akselerometer dan giroskop langsung di perangkat Android. Install aplikasi BantuSehat untuk melakukan pengukuran baru, lalu pantau riwayatnya di halaman ini."
        highlights={[
          'Akselerometer & Giroskop Real-time',
          'Analisis Hann DFT 1–15 Hz',
          'Sinkron Otomatis ke Akun Web',
        ]}
        manualOpenInstructions="Jika aplikasi sudah terpasang, buka BantuSehat di Android → Deteksi dini → Motorik → Gerakan tangan. Pengukuran sensor baru belum dapat dimulai dari web."
      />

      <LockedFeatureTrigger
        title="Rekam Tremor via Sensor IMU HP"
        buttonLabel="Mulai Rekam Sensor"
        description="Perekaman 3 postur tremor menggunakan akselerometer & giroskop hardware ponsel hanya tersedia di aplikasi Flutter Android."
        highlights={[
          'Sampling sensor akselerometer & giroskop langsung',
          'Analisis spektrum Hann DFT 1–15 Hz',
        ]}
      />

      <FrostedGlassCard padding="p-5 sm:p-7" className="border border-sky-200/80">
        <p className="text-xs font-bold uppercase tracking-wider text-sky-700">
          Sensor IMU Android · eksploratif
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-navy-800">
          Riwayat Gerakan Tangan
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-text-body">
          Halaman web ini menampilkan dan mengelola riwayat ringkasan sensor gerakan yang sudah direkam melalui aplikasi Android BantuSehat pada akun Anda. Ringkasan sinyal bersifat eksploratif dan bukan diagnosis medis.
        </p>
        <button
          type="button"
          onClick={() => void loadHistory()}
          disabled={loading}
          className="mt-5 rounded-xl bg-navy-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {loading ? 'Memuat riwayat…' : 'Muat riwayat pengukuran'}
        </button>
      </FrostedGlassCard>

      {message ? (
        <p role="alert" className="text-sm text-rose-700">
          {message}
        </p>
      ) : null}

      {records ? (
        records.length === 0 ? (
          <FrostedGlassCard padding="p-5">
            <p className="text-sm text-text-muted">Belum ada riwayat sensor gerakan.</p>
          </FrostedGlassCard>
        ) : (
          records.map((record) => {
            const rms =
              typeof record.result.rms_acceleration_m_s2 === 'number'
                ? record.result.rms_acceleration_m_s2.toFixed(3)
                : '—';
            const freq =
              typeof record.result.dominant_frequency_hz === 'number'
                ? record.result.dominant_frequency_hz.toFixed(1)
                : '—';
            const bandPct =
              typeof record.result.band_power_4_12_ratio === 'number'
                ? `${Math.round(record.result.band_power_4_12_ratio * 100)}%`
                : null;
            const gyroRms =
              typeof record.result.gyro_rms_rad_s === 'number'
                ? `${record.result.gyro_rms_rad_s.toFixed(2)} rad/s`
                : null;
            const posture =
              typeof record.result.posture === 'string' ? record.result.posture : 'eksploratif';
            const handSide =
              typeof record.result.hand_side === 'string'
                ? record.result.hand_side === 'right'
                  ? 'Tangan Kanan'
                  : 'Tangan Kiri'
                : null;
            const summaryLine = `IMU Gerakan Tangan (${handSide ?? 'tangan'}, ${posture}): Puncak ${freq} Hz, RMS ${rms} m/s²${bandPct ? `, Pita 4–12 Hz ${bandPct}` : ''}`;
            const statusBadge =
              typeof record.result.band_power_4_12_ratio === 'number' &&
              typeof record.result.rms_acceleration_m_s2 === 'number' &&
              record.result.band_power_4_12_ratio >= 0.55 &&
              record.result.rms_acceleration_m_s2 >= 0.35
                ? 'Perlu Pemantauan'
                : 'Dalam Batas Wajar';

            return (
              <FrostedGlassCard
                key={record.id}
                padding="p-4 sm:p-5"
                className="flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold text-navy-800">
                      {new Date(record.measured_at).toLocaleString('id-ID')}
                    </p>
                    <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-navy-800">
                      {posture}
                    </span>
                    {handSide ? (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-text-muted">
                        {handSide}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-sm text-text-body">
                    Puncak {freq} Hz · RMS {rms} m/s²
                    {bandPct ? ` · Pita 4–12 Hz: ${bandPct}` : ''}
                    {gyroRms ? ` · Gyro ${gyroRms}` : ''}
                  </p>
                  <p className="text-xs text-text-muted">
                    {String(record.result.sample_count ?? '—')} sampel · eksploratif, bukan penilaian
                    klinis
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleConsultAi(record, summaryLine, statusBadge)}
                    className="rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-700"
                  >
                    Konsultasikan ke Chat AI
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeRecord(record.id)}
                    className="rounded-lg border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    Hapus catatan
                  </button>
                </div>
              </FrostedGlassCard>
            );
          })
        )
      ) : null}
    </div>
  );
}
