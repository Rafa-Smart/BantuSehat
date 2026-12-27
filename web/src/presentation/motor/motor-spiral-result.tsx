'use client';

import type { SpiralSummary } from '@/domain/services/motor-assessment';
import type { MotorSavePayload } from '@/domain/services/motor-screening-records';
import { ScreeningResultCard } from '@/presentation/components/screening-flow-shell';

export function MotorSpiralResult({
  trace,
  activeSpiral,
  spiralHand,
  spiralRightPoints,
  spiralLeftPoints,
  spiralAsym,
  saving,
  saveError,
  lastSave,
  onRetrySave,
  onRetake,
}: {
  /** Gambar goresan pasien pada tangan ini (data URI SVG). */
  trace?: string;
  activeSpiral: SpiralSummary;
  spiralHand: 'right' | 'left';
  spiralRightPoints: number;
  spiralLeftPoints: number;
  spiralAsym: number | null;
  saving: boolean;
  saveError: string | null;
  lastSave: MotorSavePayload | null;
  onRetrySave: () => void;
  onRetake: () => void;
}) {
  return (
    <div className="space-y-3">
      {trace ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={trace} alt={`Goresan spiral ${spiralHand === 'right' ? 'tangan kanan' : 'tangan kiri'}`} className="mx-auto h-56 w-56 rounded-2xl border border-sky-200 bg-white" />
      ) : null}
    <ScreeningResultCard
      title={`Hasil Tes Gambar Spiral (${spiralHand === 'right' ? 'Tangan Kanan' : 'Tangan Kiri'})`}
      status={activeSpiral.meanRadialErrorPx <= 12 ? 'normal' : 'monitor'}
      reliability={
        (spiralHand === 'right' ? spiralRightPoints : spiralLeftPoints) >= 40
          ? 'high'
          : 'medium'
      }
      reliabilityNote="Dihitung dari pola putaran garis yang Anda gambar"
      metrics={[
        {
          label: 'Rata-rata Simpangan',
          value: `${activeSpiral.meanRadialErrorPx} px`,
          sublabel: `RMS ${activeSpiral.rmsRadialErrorPx} px`,
        },
        {
          label: 'Getaran Paling Kuat',
          value: activeSpiral.dominantTremorHz > 0 ? `${activeSpiral.dominantTremorHz} Hz` : '—',
          sublabel: `Pita 3–12 Hz: ${Math.round(activeSpiral.tremorBandRatio * 100)}%`,
        },
        {
          label: 'Kestabilan Kecepatan',
          value: `${activeSpiral.speedCvPct}%`,
          sublabel: `${activeSpiral.meanSpeedPxPerSec} px/dtk`,
        },
        ...(spiralAsym != null
          ? [
              {
                label: 'Beda Kanan/Kiri',
                value: `${spiralAsym}%`,
                tone: (spiralAsym > 25 ? 'amber' : 'green') as 'amber' | 'green',
              },
            ]
          : []),
      ]}
      interpretation={`Rata-rata simpangan garis ${activeSpiral.meanRadialErrorPx} px (RMS ${activeSpiral.rmsRadialErrorPx} px) dengan getaran paling kuat pada ${activeSpiral.dominantTremorHz} Hz (persentase getaran ${Math.round(activeSpiral.tremorBandRatio * 100)}%).`}
      whenToSeeDoctor="Periksakan ke dokter saraf bila getaran tangan mengganggu aktivitas harian seperti menulis atau memegang gelas."
      shareableSummary={`BantuSehat · Gambar Spiral (${spiralHand}): Simpangan ${activeSpiral.meanRadialErrorPx} px, Getaran ${activeSpiral.dominantTremorHz} Hz`}
      saving={saving}
      saveError={saveError}
      onRetrySave={onRetrySave}
      chatHandoff={{
        instrumentTab: 'spiral_drawing',
        instrumentLabel: 'Tes Gambar Spiral',
        summary: `Gambar Spiral (${spiralHand === 'right' ? 'Tangan Kanan' : 'Tangan Kiri'}): Simpangan ${activeSpiral.meanRadialErrorPx} px (RMS ${activeSpiral.rmsRadialErrorPx} px), Getaran ${activeSpiral.dominantTremorHz} Hz, Pita 3–12 Hz ${Math.round(activeSpiral.tremorBandRatio * 100)}%.`,
        measurementId:
          lastSave?.instrument_id === 'spiral_drawing'
            ? lastSave.id
            : undefined,
      }}
      onRetake={onRetake}
    />
    </div>
  );
}
