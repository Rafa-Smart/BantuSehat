'use client';

import type { MutableRefObject } from 'react';
import type { SpiralSummary } from '@/domain/services/motor-assessment';
import type { MotorSavePayload } from '@/domain/services/motor-screening-records';
import { ScreeningResultCard } from '@/presentation/components/screening-flow-shell';

export function MotorSpiralResult({
  activeSpiral,
  spiralHand,
  spiralRightPoints,
  spiralLeftPoints,
  spiralAsym,
  saving,
  saveError,
  lastSaveRef,
  onRetrySave,
  onRetake,
}: {
  activeSpiral: SpiralSummary;
  spiralHand: 'right' | 'left';
  spiralRightPoints: number;
  spiralLeftPoints: number;
  spiralAsym: number | null;
  saving: boolean;
  saveError: string | null;
  lastSaveRef: MutableRefObject<MotorSavePayload | null>;
  onRetrySave: () => void;
  onRetake: () => void;
}) {
  return (
    <ScreeningResultCard
      title={`Hasil Spiral Archimedes (${spiralHand === 'right' ? 'Tangan Kanan' : 'Tangan Kiri'})`}
      status={activeSpiral.meanRadialErrorPx <= 12 ? 'normal' : 'monitor'}
      reliability={
        (spiralHand === 'right' ? spiralRightPoints : spiralLeftPoints) >= 40
          ? 'high'
          : 'medium'
      }
      reliabilityNote="Proyeksi putaran terdekat + Hann DFT (3–12 Hz)"
      metrics={[
        {
          label: 'Error Radial',
          value: `${activeSpiral.meanRadialErrorPx} px`,
          sublabel: `RMS ${activeSpiral.rmsRadialErrorPx} px`,
        },
        {
          label: 'Tremor Dominan',
          value: activeSpiral.dominantTremorHz > 0 ? `${activeSpiral.dominantTremorHz} Hz` : '—',
          sublabel: `Pita 3–12 Hz: ${Math.round(activeSpiral.tremorBandRatio * 100)}%`,
        },
        {
          label: 'CV Kecepatan',
          value: `${activeSpiral.speedCvPct}%`,
          sublabel: `${activeSpiral.meanSpeedPxPerSec} px/dtk`,
        },
        ...(spiralAsym != null
          ? [
              {
                label: 'Asimetri Ka/Ki',
                value: `${spiralAsym}%`,
                tone: (spiralAsym > 25 ? 'amber' : 'green') as 'amber' | 'green',
              },
            ]
          : []),
      ]}
      interpretation={`Simpangan radial rerata ${activeSpiral.meanRadialErrorPx} px (RMS ${activeSpiral.rmsRadialErrorPx} px) dengan puncak osilasi ${activeSpiral.dominantTremorHz} Hz (pita tremor ${Math.round(activeSpiral.tremorBandRatio * 100)}%).`}
      whenToSeeDoctor="Konsultasikan ke dokter saraf bila getaran tangan mengganggu aktivitas harian seperti menulis atau memegang gelas."
      shareableSummary={`BantuSehat · Spiral (${spiralHand}): Error ${activeSpiral.meanRadialErrorPx} px, Tremor ${activeSpiral.dominantTremorHz} Hz`}
      saving={saving}
      saveError={saveError}
      onRetrySave={onRetrySave}
      chatHandoff={{
        instrumentTab: 'spiral_drawing',
        instrumentLabel: 'Spiral Archimedes',
        summary: `Spiral (${spiralHand === 'right' ? 'Tangan Kanan' : 'Tangan Kiri'}): Error ${activeSpiral.meanRadialErrorPx} px (RMS ${activeSpiral.rmsRadialErrorPx} px), Tremor ${activeSpiral.dominantTremorHz} Hz, Pita 3–12 Hz ${Math.round(activeSpiral.tremorBandRatio * 100)}%.`,
        measurementId:
          lastSaveRef.current?.instrument_id === 'spiral_drawing'
            ? lastSaveRef.current.id
            : undefined,
      }}
      onRetake={onRetake}
    />
  );
}
