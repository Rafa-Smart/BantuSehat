'use client';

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
  lastSave,
  onRetrySave,
  onRetake,
}: {
  activeTap: TappingSummary;
  tapHand: 'right' | 'left';
  tapAsym: number | null;
  saving: boolean;
  saveError: string | null;
  lastSave: MotorSavePayload | null;
  onRetrySave: () => void;
  onRetake: () => void;
}) {
  return (
    <ScreeningResultCard
      title={`Hasil Tes Ketuk Jari (${tapHand === 'right' ? 'Tangan Kanan' : 'Tangan Kiri'})`}
      status={
        activeTap.fatigueRatio <= 1.25 && activeTap.hesitationCount <= 1
          ? 'normal'
          : 'monitor'
      }
      reliability={activeTap.totalTaps >= 12 ? 'high' : 'medium'}
      reliabilityNote="Dihitung dari kecepatan ketuk per 2 detik, kelelahan & jeda ragu-ragu"
      metrics={[
        {
          label: 'Jumlah & Kecepatan',
          value: `${activeTap.totalTaps} ketukan`,
          sublabel: `${activeTap.frequencyHz} Hz`,
        },
        {
          label: 'Kestabilan Jeda Ketuk',
          value: `${activeTap.itiCvPct}%`,
          sublabel: `Rata-rata ${activeTap.meanItiMs} ms`,
        },
        {
          label: 'Tanda Kelelahan',
          value: `${activeTap.fatigueRatio}×`,
          sublabel: `Kemiringan ${activeTap.fatigueSlopePerBin} · ${activeTap.hesitationCount} jeda ragu-ragu`,
        },
        ...(tapAsym != null
          ? [
              {
                label: 'Beda Kanan/Kiri',
                value: `${tapAsym}%`,
                tone: (tapAsym > 20 ? 'amber' : 'green') as 'amber' | 'green',
              },
            ]
          : []),
      ]}
      chart={
        <BarComparisonChart
          title="Kecepatan Ketuk per 2 Detik"
          items={activeTap.binCounts5.map((cnt, idx) => ({
            label: `${idx * 2}–${(idx + 1) * 2} detik`,
            value: cnt,
            maxValue: Math.max(10, ...activeTap.binCounts5),
            valueText: `${cnt} ketukan`,
            colorClass: idx < 2 ? 'bg-sky-600' : idx < 4 ? 'bg-teal-600' : 'bg-navy-800',
          }))}
        />
      }
      interpretation={`Anda mencapai ${activeTap.totalTaps} ketukan dalam 10 detik (${activeTap.frequencyHz} Hz), tanda kelelahan ${activeTap.fatigueRatio}×, dan ${activeTap.hesitationCount} jeda ragu-ragu.`}
      whenToSeeDoctor="Periksakan ke dokter saraf bila gerakan jari terasa kaku, makin lama makin lambat, atau sangat tidak seimbang kiri dan kanan."
      shareableSummary={`BantuSehat · Ketuk Jari (${tapHand}): ${activeTap.totalTaps} ketukan (${activeTap.frequencyHz} Hz)`}
      saving={saving}
      saveError={saveError}
      onRetrySave={onRetrySave}
      chatHandoff={{
        instrumentTab: 'finger_tapping',
        instrumentLabel: 'Tes Ketuk Jari',
        summary: `Ketuk Jari (${tapHand === 'right' ? 'Tangan Kanan' : 'Tangan Kiri'}): ${activeTap.totalTaps} ketukan (${activeTap.frequencyHz} Hz), tanda kelelahan ${activeTap.fatigueRatio}×, ${activeTap.hesitationCount} jeda ragu-ragu.`,
        measurementId:
          lastSave?.instrument_id === 'finger_tapping'
            ? lastSave.id
            : undefined,
      }}
      onRetake={onRetake}
    />
  );
}
