'use client';

import { ClinicalDetailPage } from '../clinical-detail/clinical-detail-page';

import { useState } from 'react';
import { AndroidFeatureLockBanner } from '@/presentation/components/android-feature-lock-banner';
import { LockedFeatureTrigger } from '@/presentation/components/locked-feature-trigger';
import { ScreeningStageStepper } from '@/presentation/components/screening-flow-shell';
import { METHODOLOGY, type MotorTab } from './motor-constants';
import { MotorHeaderCard } from './motor-header-card';
import { MotorHistoryCard } from './motor-history-card';
import { MotorSpiralPanel } from './motor-spiral-panel';
import { resolveMotorStage } from './motor-stage';
import { MotorTappingPanel } from './motor-tapping-panel';
import { useMotorMeasurements } from './use-motor-measurements';
import { useSpiralAnalysis } from './use-spiral-analysis';
import { useSpiralDrawing } from './use-spiral-drawing';
import { useTappingSession } from './use-tapping-session';

export function MotorScreeningScreen() {
  const [tab, setTab] = useState<MotorTab>('spiral');
  // Urutan pemanggilan menjaga urutan efek lama: efek kanvas lebih dulu, lalu efek muat riwayat.
  const drawing = useSpiralDrawing({ tab });
  const measurements = useMotorMeasurements();
  const { saving, saveError, lastSaveRef, setSaveError, persistMotorMeasurement } = measurements;
  const spiral = useSpiralAnalysis({
    spiralHand: drawing.spiralHand,
    pointsRef: drawing.pointsRef,
    persistMotorMeasurement,
    setSaveError,
  });
  const tapping = useTappingSession({
    tapTimerRef: drawing.tapTimerRef,
    cancelTapTimer: drawing.cancelTapTimer,
    persistMotorMeasurement,
    setSaveError,
  });

  const currentStage = resolveMotorStage({
    tab,
    activeSpiral: spiral.activeSpiral,
    pointCount: drawing.pointCount,
    tapRunning: tapping.tapRunning,
    activeTap: tapping.activeTap,
  });

  return (
    <ClinicalDetailPage
      evidenceTopic="motor"
      title="Skrining Motorik"
      description="Pilih tugas spiral atau ketukan jari, atau buka riwayat pengukuran sensor Android."
    >
      <ScreeningStageStepper
        current={currentStage}
        methodology={METHODOLOGY}
        includePractice={false}
      />

      <AndroidFeatureLockBanner
        variant="companion"
        title="Pengukuran Keseimbangan Romberg tersedia di Android"
        description="Web mendukung tugas spiral dan finger tapping. Pengukuran Romberg memerlukan sensor gerak ponsel Android; riwayat yang tersimpan ke akun dapat dimuat pada halaman ini."
        highlights={['Sensor IMU Android', 'Riwayat akun dapat dibuka di web']}
        manualOpenInstructions="Jika aplikasi sudah terpasang, buka BantuSehat di Android → Deteksi dini → Motorik & keseimbangan."
      />

      <LockedFeatureTrigger
        title="Tes Keseimbangan Romberg 2D (Sensor IMU)"
        buttonLabel="Mulai Tes Romberg"
        description="Pengukuran keseimbangan Romberg membutuhkan sensor gerak (akselerometer & giroskop) di aplikasi Flutter Android."
        highlights={[
          'Sensor gerak ponsel Android (sensors_plus)',
          'Tugas Spiral & Finger Tapping tetap dapat dijalankan di Web',
        ]}
      />

      <MotorHeaderCard
        tab={tab}
        onSelectSpiral={() => {
          tapping.cancelTapping();
          setTab('spiral');
        }}
        onSelectTapping={() => setTab('tapping')}
      />

      {tab === 'spiral' ? (
        <MotorSpiralPanel
          drawing={drawing}
          analysis={spiral}
          saving={saving}
          saveError={saveError}
          lastSaveRef={lastSaveRef}
          onRetrySave={() => void measurements.retrySaveLastResult()}
        />
      ) : (
        <MotorTappingPanel
          tapping={tapping}
          saving={saving}
          saveError={saveError}
          lastSaveRef={lastSaveRef}
          onRetrySave={() => void measurements.retrySaveLastResult()}
        />
      )}

      <MotorHistoryCard
        history={measurements.history}
        historyError={measurements.historyError}
        onReload={() => void measurements.loadHistory()}
        onDelete={(id) => void measurements.handleDeleteHistory(id)}
      />
    </ClinicalDetailPage>
  );
}
