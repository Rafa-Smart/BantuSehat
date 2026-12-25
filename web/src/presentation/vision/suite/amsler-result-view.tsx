'use client';

import { ScreeningResultCard } from '@/presentation/components/screening-flow-shell';
import type { AmslerSession } from './use-amsler-session';

interface Props {
  session: AmslerSession;
  saving: boolean;
  saveError: string | null;
}

export function AmslerResultView({ session, saving, saveError }: Props) {
  const { amslerUsesLens, rightAmslerSum, leftAmslerSum, measurementId, retrySaveAmsler, retakeAmsler } = session;
  const totalMarked = rightAmslerSum.markedCount + leftAmslerSum.markedCount;
  const amslerStatus = totalMarked === 0 ? 'normal' : 'consult';
  const amslerInterp =
    totalMarked === 0
      ? 'Tidak ada garis bengkok atau bagian hilang yang Anda tandai di kedua mata. Ulangi secara berkala, terutama bila Anda berisiko gangguan pusat penglihatan (makula).'
      : `Ada bagian yang Anda tandai (Kanan: ${rightAmslerSum.markedCount} sel, Kiri: ${leftAmslerSum.markedCount} sel). Garis bergelombang atau bagian hilang di pusat penglihatan perlu diperiksa dokter spesialis mata.`;
  const amslerSummaryText = `Ka ${rightAmslerSum.isNormal ? 'Normal' : `${rightAmslerSum.markedCount} sel`} · Ki ${leftAmslerSum.isNormal ? 'Normal' : `${leftAmslerSum.markedCount} sel`}`;
  return (
    <ScreeningResultCard
      title="Hasil Tes Garis Kisi untuk Pusat Penglihatan (Amsler 20×20)"
      status={amslerStatus}
      reliability="medium"
      reliabilityNote="Berdasarkan tanda yang Anda buat di kisi 20×20, jarak sekitar 30 cm"
      metrics={[
        {
          label: 'Mata Kanan',
          value: rightAmslerSum.isNormal ? 'Normal' : `${rightAmslerSum.markedCount} sel`,
          sublabel: rightAmslerSum.isNormal ? '0% grid' : `${rightAmslerSum.affectedPct}% grid`,
        },
        {
          label: 'Mata Kiri',
          value: leftAmslerSum.isNormal ? 'Normal' : `${leftAmslerSum.markedCount} sel`,
          sublabel: leftAmslerSum.isNormal ? '0% grid' : `${leftAmslerSum.affectedPct}% grid`,
        },
        {
          label: 'Memakai Kacamata',
          value: amslerUsesLens ? 'Dipakai' : 'Tidak',
        },
      ]}
      interpretation={amslerInterp}
      whenToSeeDoctor="Segera konsultasi ke dokter mata bila garis lurus tampak bergelombang, terputus, atau muncul bercak gelap mendadak di pusat penglihatan."
      shareableSummary={`Garis kisi Amsler 20×20: ${amslerSummaryText}`}
      saving={saving}
      saveError={saveError}
      onRetrySave={retrySaveAmsler}
      onRetake={retakeAmsler}
      chatHandoff={{
        instrumentTab: 'amsler_grid',
        instrumentLabel: 'Tes Garis Kisi (Amsler 20×20)',
        summary: amslerSummaryText,
        measurementId,
      }}
    />
  );
}
