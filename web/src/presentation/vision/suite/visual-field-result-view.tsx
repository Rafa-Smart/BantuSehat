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
  const { measurementIdRef, retrySaveVisualField, retakeVisualField } = session;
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
      ? 'Seluruh stimulus di keempat kuadran terdeteksi baik pada kedua mata dengan fiksasi stabil. Tetap periksa mata rutin terutama bila memiliki faktor risiko glaukoma.'
      : vfStatus === 'monitor'
        ? `Terdapat ${totalMissed} stimulus yang terlewat atau kehilangan fiksasi (${totalFixLoss}). Coba ulangi di ruangan redup sambil menjaga pandangan tetap lurus ke tanda + tengah.`
        : `Terdapat ${totalMissed} stimulus terlewat (Ka ${vfRightSummary.missedCount}/${vfRightSummary.totalTrials}, Ki ${vfLeftSummary.missedCount}/${vfLeftSummary.totalTrials}). Temuan ini perlu dikonfirmasi dengan perimetri klinis oleh dokter spesialis mata.`;
  return (
    <ScreeningResultCard
      title="Tugas Deteksi Stimulus di Layar (Eksploratif)"
      status={vfStatus}
      reliability={rel}
      reliabilityNote={`FP Ka ${vfRightSummary.falsePositives}/Ki ${vfLeftSummary.falsePositives} · Fixation Loss Ka ${vfRightSummary.fixationLosses}/Ki ${vfLeftSummary.fixationLosses}`}
      metrics={[
        {
          label: 'Total Terlewat',
          value: `${totalMissed}`,
          sublabel: `dari ${vfRightSummary.totalTrials + vfLeftSummary.totalTrials} paparan`,
        },
        {
          label: 'Terlewat Kanan',
          value: `${vfRightSummary.missedCount}/${vfRightSummary.totalTrials}`,
          sublabel: `RT ${vfRightSummary.medianRtMs ?? 0} ms`,
        },
        {
          label: 'Terlewat Kiri',
          value: `${vfLeftSummary.missedCount}/${vfLeftSummary.totalTrials}`,
          sublabel: `RT ${vfLeftSummary.medianRtMs ?? 0} ms`,
        },
      ]}
      chart={
        <QuadrantHeatmapChart
          title="Peta Persentase Terlihat Per Kuadran"
          rightSeenRatio={vfRightSummary.seenRatioByQuadrant}
          leftSeenRatio={vfLeftSummary.seenRatioByQuadrant}
        />
      }
      interpretation={vfInterp}
      whenToSeeDoctor="Segera periksa dokter mata bila lapang pandang terasa menyempit atau memiliki riwayat glaukoma."
      shareableSummary={`Lapang Pandang 20-Trial: Ka terlewat ${vfRightSummary.missedCount}/${vfRightSummary.totalTrials}, Ki terlewat ${vfLeftSummary.missedCount}/${vfLeftSummary.totalTrials}.`}
      saving={saving}
      saveError={saveError}
      onRetrySave={() => retrySaveVisualField(vfRightSummary, vfLeftSummary, rel)}
      onRetake={retakeVisualField}
      chatHandoff={{
        instrumentTab: 'visual_field_screening',
        instrumentLabel: 'Skrining Lapang Pandang (20 Trial)',
        summary: `Total terlewat ${totalMissed} (Ka ${vfRightSummary.missedCount}/${vfRightSummary.totalTrials}, Ki ${vfLeftSummary.missedCount}/${vfLeftSummary.totalTrials})`,
        measurementId: measurementIdRef.current ?? undefined,
      }}
    />
  );
}
