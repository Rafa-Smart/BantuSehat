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
  const { saving, saveError, lastSave, setSaveError, persistMotorMeasurement } = measurements;
  const spiral = useSpiralAnalysis({
    spiralHand: drawing.spiralHand,
    pointsRef: drawing.pointsRef,
    advance: drawing.guided.advance,
    clearStroke: drawing.clearStroke,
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
    activeSpiral: drawing.guided.phase === 'done' ? spiral.spiralRight : null,
    pointCount: drawing.pointCount,
    tapRunning: tapping.tapRunning,
    activeTap: tapping.activeTap,
  });

  return (
    <ClinicalDetailPage
      evidenceTopic="motor"
      title="Tes Gerak & Tremor"
      description="Pilih tes gambar spiral atau ketuk jari, atau buka riwayat pengukuran sensor Android."
    >
      <ScreeningStageStepper
        current={currentStage}
        methodology={METHODOLOGY}
        includePractice={false}
      />

      <AndroidFeatureLockBanner
        variant="companion"
        title="Tes Keseimbangan tersedia di Aplikasi Android"
        description="Di web Anda bisa melakukan tes gambar spiral dan tes ketuk jari. Tes keseimbangan memerlukan sensor gerak ponsel Android; riwayat yang tersimpan ke akun bisa dibuka di halaman ini."
        highlights={['Sensor gerak ponsel Android', 'Riwayat tersimpan bisa dibuka di web']}
        manualOpenInstructions="Jika aplikasi sudah terpasang, buka BantuSehat di Android → Deteksi Dini → Gerak & Tremor."
      />

      <LockedFeatureTrigger
        title="Tes Keseimbangan (Sensor Gerak Ponsel)"
        buttonLabel="Mulai Tes Keseimbangan"
        description="Tes keseimbangan ini memerlukan sensor gerak ponsel (akselerometer & giroskop) di aplikasi Android."
        highlights={[
          'Sensor gerak ponsel Android (sensors_plus)',
          'Tes gambar spiral & ketuk jari tetap bisa dijalankan di web',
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
          lastSave={lastSave}
          onRetrySave={() => void measurements.retrySaveLastResult()}
        />
      ) : (
        <MotorTappingPanel
          tapping={tapping}
          saving={saving}
          saveError={saveError}
          lastSave={lastSave}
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
