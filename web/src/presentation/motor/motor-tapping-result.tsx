'use client';

import type { MutableRefObject } from 'react';
import type { TappingSummary } from '@/domain/services/motor-assessment';
import type { MotorSavePayload } from '@/domain/services/motor-screening-records';
import { BarComparisonChart } from '@/presentation/components/screening-charts';
import { ScreeningResultCard } from '@/presentation/components/screening-flow-shell';

export function MotorTappingResult({
  activeTap,
  tapHand,
  tapAsym,
  saving,
  saveError,
  lastSaveRef,
  onRetrySave,
  onRetake,
}: {
  activeTap: TappingSummary;
  tapHand: 'right' | 'left';
  tapAsym: number | null;
  saving: boolean;
  saveError: string | null;
  lastSaveRef: MutableRefObject<MotorSavePayload | null>;
  onRetrySave: () => void;
  onRetake: () => void;
}) {
  return (
    <ScreeningResultCard
      title={`Hasil Finger Tapping (${tapHand === 'right' ? 'Tangan Kanan' : 'Tangan Kiri'})`}
      status={
        activeTap.fatigueRatio <= 1.25 && activeTap.hesitationCount <= 1
          ? 'normal'
          : 'monitor'
      }
      reliability={activeTap.totalTaps >= 12 ? 'high' : 'medium'}
      reliabilityNote="5-bin tempo 2 detik · regresi kelelahan & hesitasi"
      metrics={[
        {
          label: 'Total & Laju',
          value: `${activeTap.totalTaps} tap`,
          sublabel: `${activeTap.frequencyHz} Hz`,
        },
        {
          label: 'Variabilitas ITI',
          value: `${activeTap.itiCvPct}%`,
          sublabel: `Rerata ${activeTap.meanItiMs} ms`,
        },
        {
          label: 'Rasio Kelelahan',
          value: `${activeTap.fatigueRatio}×`,
          sublabel: `Slope ${activeTap.fatigueSlopePerBin} · ${activeTap.hesitationCount} hesitasi`,
        },
        ...(tapAsym != null
          ? [
              {
                label: 'Asimetri Ka/Ki',
                value: `${tapAsym}%`,
                tone: (tapAsym > 20 ? 'amber' : 'green') as 'amber' | 'green',
              },
            ]
          : []),
      ]}
      chart={
        <BarComparisonChart
          title="Distribusi Tempo Ketukan per 2 Detik"
          items={activeTap.binCounts5.map((cnt, idx) => ({
            label: `${idx * 2}–${(idx + 1) * 2} detik`,
            value: cnt,
            maxValue: Math.max(10, ...activeTap.binCounts5),
            valueText: `${cnt} tap`,
            colorClass: idx < 2 ? 'bg-sky-600' : idx < 4 ? 'bg-teal-600' : 'bg-navy-800',
          }))}
        />
      }
      interpretation={`Mencapai ${activeTap.totalTaps} ketukan dalam 10 detik (${activeTap.frequencyHz} Hz), rasio kelelahan ${activeTap.fatigueRatio}×, dan ${activeTap.hesitationCount} hesitasi.`}
      whenToSeeDoctor="Konsultasikan ke dokter saraf bila gerakan jari terasa kaku, melambat progresif, atau sangat tidak seimbang kiri vs kanan."
      shareableSummary={`BantuSehat · Finger Tapping (${tapHand}): ${activeTap.totalTaps} tap (${activeTap.frequencyHz} Hz)`}
      saving={saving}
      saveError={saveError}
      onRetrySave={onRetrySave}
      chatHandoff={{
        instrumentTab: 'finger_tapping',
        instrumentLabel: 'Finger Tapping',
        summary: `Finger Tapping (${tapHand === 'right' ? 'Tangan Kanan' : 'Tangan Kiri'}): ${activeTap.totalTaps} ketukan (${activeTap.frequencyHz} Hz), rasio kelelahan ${activeTap.fatigueRatio}×, ${activeTap.hesitationCount} hesitasi.`,
        measurementId:
          lastSaveRef.current?.instrument_id === 'finger_tapping'
            ? lastSaveRef.current.id
            : undefined,
      }}
      onRetake={onRetake}
    />
  );
}
