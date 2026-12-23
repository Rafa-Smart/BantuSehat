'use client';

import { ClinicalDetailPage } from '../clinical-detail/clinical-detail-page';

import { useEffect, useRef, useState } from 'react';
import { createUuidV4, saveMeasurementRecord } from '@/composition/measurements';
import {
  evaluateFetalSession,
  FETAL_TARGET_KICKS,
  FETAL_WINDOW_SECONDS,
  formatClock,
} from '@/domain/services/fetal-movement';
import { WorkspacePanel } from '../workspace/workspace-panel';
import { ScreeningResultCard } from '@/presentation/components/screening-flow-shell';
import { MeasurementHistoryList } from './measurement-history-list';
import { useMeasurementLogHistory } from './use-measurement-log-history';

const FETAL_STATUS_LABEL: Record<string, string> = {
  reached: 'Target 10 tercapai',
  window_elapsed: 'Kurang dari 10 dalam 2 jam',
  stopped_early: 'Dihentikan sebelum target',
};

/** Count-to-10 fetal movement tracker (Buku KIA Kemenkes: <10 gerakan/2 jam -> periksa segera). */
export function FetalMovementCounterScreen() {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [kickCount, setKickCount] = useState(0);
  const [stoppedAt, setStoppedAt] = useState<number | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const { history, loadHistory } = useMeasurementLogHistory('fetal_movement');
  const savedRef = useRef(false);

  const endedAt = stoppedAt ?? now;
  const elapsedSeconds = startedAt ? Math.floor((endedAt - startedAt) / 1000) : 0;
  const evaluation = evaluateFetalSession({
    kickCount,
    elapsedSeconds,
    stoppedByUser: stoppedAt !== null,
  });
  const running = startedAt !== null && !evaluation.finished;

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if (!evaluation.finished || savedRef.current || startedAt === null) return;
    savedRef.current = true;
    const duration = Math.min(elapsedSeconds, FETAL_WINDOW_SECONDS);
    void saveMeasurementRecord({
      id: createUuidV4(),
      instrument_id: 'fetal_movement',
      source_type: 'manual',
      measured_at: new Date().toISOString(),
      protocol_version: 'count-to-10-1.0',
      algorithm_version: 'acog-count-to-10',
      quality_status: 'manual',
      result: { kick_count: kickCount, duration_seconds: duration, status: evaluation.status },
    }).then(() => loadHistory()).catch(() => setSaveError('Hasil belum tersimpan ke akun. Hasil di layar tetap berlaku.'));
  }, [evaluation.finished, evaluation.status, elapsedSeconds, kickCount, startedAt, loadHistory]);

  const reset = () => {
    savedRef.current = false;
    setStartedAt(null);
    setStoppedAt(null);
    setKickCount(0);
    setSaveError(null);
  };

  const recordKick = () => {
    if (evaluation.finished) return;
    const stamp = Date.now();
    if (startedAt === null) setStartedAt(stamp);
    setNow(stamp);
    setKickCount((count) => count + 1);
  };

  const minutes = Math.max(1, Math.round(elapsedSeconds / 60));
  const remaining = Math.max(0, FETAL_WINDOW_SECONDS - elapsedSeconds);

  return (
    <ClinicalDetailPage
      evidenceTopic="fetalMovement"
      title="Hitung Gerakan Janin (Count-to-10)"
      description="Berdasarkan Buku KIA Kemenkes (trimester ke-3): idealnya tercapai minimal 10 gerakan dalam 2 jam saat ibu rileks/miring kiri."
      backLabel="Kembali"
    >

      <WorkspacePanel className="space-y-4 p-6 text-center">
        <p className="text-4xl font-extrabold text-sky-700">{kickCount} / {FETAL_TARGET_KICKS}</p>
        <p className="text-sm text-text-muted">
          {startedAt
            ? `Waktu berjalan ${formatClock(elapsedSeconds)}${evaluation.finished ? '' : ` · sisa ${formatClock(remaining)} dari 2 jam`}`
            : 'Tekan tombol di bawah setiap kali janin terasa bergerak. Penghitung waktu 2 jam mulai pada gerakan pertama.'}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={recordKick}
            disabled={evaluation.finished}
            className="rounded-2xl bg-sky-600 px-8 py-4 text-base font-bold text-white hover:bg-sky-700 disabled:opacity-50"
          >
            Catat 1 Gerakan Janin
          </button>
          {running ? (
            <button
              type="button"
              onClick={() => setStoppedAt(Date.now())}
              className="rounded-2xl border border-slate-300 bg-white px-5 py-4 text-sm font-semibold text-navy-800"
            >
              Selesaikan Sesi
            </button>
          ) : null}
        </div>
      </WorkspacePanel>

      {evaluation.finished ? (
        <>
          <ScreeningResultCard
            title={evaluation.title}
            status={evaluation.severity}
            reliability="high"
            metrics={[
              { label: 'Jumlah Gerakan', value: `${kickCount}×` },
              { label: 'Durasi', value: `${minutes} mnt` },
            ]}
            interpretation={evaluation.interpretation}
            whenToSeeDoctor="Segera ke bidan, Puskesmas, atau IGD bila gerakan janin <10 kali dalam 2 jam, terasa jauh berkurang dari biasanya, atau tidak terasa bergerak sama sekali."
            shareableSummary={`Hitung Gerakan Janin: ${kickCount} gerakan dalam ${minutes} menit.`}
            onRetake={reset}
          />
          {saveError ? <p className="text-sm text-amber-700">{saveError}</p> : null}
        </>
      ) : null}
      <MeasurementHistoryList
        title="Riwayat Gerakan Janin"
        emptyText="Belum ada sesi gerakan janin."
        records={history}
        primary={(r) => `${String(r.result?.kick_count ?? 0)} gerakan`}
        secondary={(r) => FETAL_STATUS_LABEL[String(r.result?.status)] ?? '-'}
      />
    </ClinicalDetailPage>
  );
}
