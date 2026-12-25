'use client';

import { QuadrantHeatmapChart } from '@/presentation/components/screening-charts';
import { ScreeningResultCard } from '@/presentation/components/screening-flow-shell';
import type { VisualFieldSummary } from '@/domain/services/vision-suite';
import { combineVfReliability, type VisualFieldSession } from './use-visual-field-session';

interface Props {
  session: VisualFieldSession;
  vfRightSummary: VisualFieldSummary;
  vfLeftSummary: VisualFieldSummary;
  saving: boolean;
  saveError: string | null;
}

export function VisualFieldResultView({ session, vfRightSummary, vfLeftSummary, saving, saveError }: Props) {
  const { measurementId, retrySaveVisualField, retakeVisualField } = session;
  const totalMissed = vfRightSummary.missedCount + vfLeftSummary.missedCount;
  const totalFixLoss = vfRightSummary.fixationLosses + vfLeftSummary.fixationLosses;
  const fixLossRate = totalFixLoss / 4;
  const rel = combineVfReliability(vfRightSummary, vfLeftSummary);
  const vfStatus =
    totalMissed === 0 && fixLossRate <= 0.2
      ? 'normal'
      : totalMissed <= 2
        ? 'monitor'
        : 'consult';
  const vfInterp =
    vfStatus === 'normal'
      ? 'Semua titik di keempat sudut terlihat oleh kedua mata, dan pandangan Anda tetap ke tengah. Tetap periksa mata rutin, terutama bila Anda berisiko glaukoma.'
      : vfStatus === 'monitor'
        ? `Terdapat ${totalMissed} titik yang terlewat atau pandangan bergeser dari tengah (${totalFixLoss}). Coba ulangi di ruangan redup sambil terus menatap tanda + di tengah.`
        : `Terdapat ${totalMissed} titik terlewat (Ka ${vfRightSummary.missedCount}/${vfRightSummary.totalTrials}, Ki ${vfLeftSummary.missedCount}/${vfLeftSummary.totalTrials}). Hasil ini perlu dipastikan dengan pemeriksaan luas pandangan (perimetri) oleh dokter spesialis mata.`;
  return (
    <ScreeningResultCard
      title="Hasil Tes Luas Pandangan (Tes Awal)"
      status={vfStatus}
      reliability={rel}
      reliabilityNote={`Tekan tanpa titik: Ka ${vfRightSummary.falsePositives}/Ki ${vfLeftSummary.falsePositives} · Pandangan bergeser: Ka ${vfRightSummary.fixationLosses}/Ki ${vfLeftSummary.fixationLosses}`}
      metrics={[
        {
          label: 'Total Terlewat',
          value: `${totalMissed}`,
          sublabel: `dari ${vfRightSummary.totalTrials + vfLeftSummary.totalTrials} paparan`,
        },
        {
          label: 'Terlewat Kanan',
          value: `${vfRightSummary.missedCount}/${vfRightSummary.totalTrials}`,
          sublabel: `Reaksi ${vfRightSummary.medianRtMs ?? 0} ms`,
        },
        {
          label: 'Terlewat Kiri',
          value: `${vfLeftSummary.missedCount}/${vfLeftSummary.totalTrials}`,
          sublabel: `Reaksi ${vfLeftSummary.medianRtMs ?? 0} ms`,
        },
      ]}
      chart={
        <QuadrantHeatmapChart
          title="Persentase Titik Terlihat di Tiap Sudut (Kuadran)"
          rightSeenRatio={vfRightSummary.seenRatioByQuadrant}
          leftSeenRatio={vfLeftSummary.seenRatioByQuadrant}
        />
      }
      interpretation={vfInterp}
      whenToSeeDoctor="Segera periksa ke dokter mata bila pandangan samping terasa menyempit atau Anda punya riwayat glaukoma."
      shareableSummary={`Luas pandangan (20 kali): Ka terlewat ${vfRightSummary.missedCount}/${vfRightSummary.totalTrials}, Ki terlewat ${vfLeftSummary.missedCount}/${vfLeftSummary.totalTrials}.`}
      saving={saving}
      saveError={saveError}
      onRetrySave={() => retrySaveVisualField(vfRightSummary, vfLeftSummary, rel)}
      onRetake={retakeVisualField}
      chatHandoff={{
        instrumentTab: 'visual_field_screening',
        instrumentLabel: 'Tes Luas Pandangan (20 Kali)',
        summary: `Total terlewat ${totalMissed} (Ka ${vfRightSummary.missedCount}/${vfRightSummary.totalTrials}, Ki ${vfLeftSummary.missedCount}/${vfLeftSummary.totalTrials})`,
        measurementId,
      }}
    />
  );
}
