'use client';

import { BarComparisonChart } from '@/presentation/components/screening-charts';
import { ScreeningResultCard } from '@/presentation/components/screening-flow-shell';
import type { ContrastSession } from './use-contrast-session';

interface Props {
  session: ContrastSession;
  saving: boolean;
  saveError: string | null;
}

export function ContrastResultView({ session, saving, saveError }: Props) {
  const { csRightLogCs, csLeftLogCs, measurementId, resetContrast, retrySaveContrast } = session;
  const minLogCs = Math.min(csRightLogCs, csLeftLogCs);
  const csStatus =
    minLogCs >= 1.5 ? 'normal' : minLogCs >= 1.2 ? 'monitor' : 'consult';
  const csInterpretation =
    csStatus === 'normal'
      ? `Skor kontras kedua mata (Ka ${csRightLogCs.toFixed(2)}, Ki ${csLeftLogCs.toFixed(2)}) berada pada rentang baik (≥ 1.50). Tetap periksa mata bila pandangan terasa berkabut atau silau.`
      : csStatus === 'monitor'
        ? `Skor kontras mata ${csRightLogCs < csLeftLogCs ? 'Kanan' : 'Kiri'} (${minLogCs.toFixed(2)}) sedikit menurun (1.20–1.49). Ulangi di ruangan dengan cahaya merata dan layar tidak silau.`
        : `Skor kontras salah satu mata (${minLogCs.toFixed(2)}) di bawah batas 1.20. Ini bisa menyertai lensa mata keruh (katarak) atau gangguan selaput jala/saraf mata (retina/saraf optik); periksakan ke dokter mata.`;
  return (
    <ScreeningResultCard
      title="Hasil Tes Kontras Huruf (Tes Awal)"
      status={csStatus}
      reliability="medium"
      reliabilityNote="Berdasarkan jawaban Anda di layar, bukan pengukuran resmi"
      metrics={[
        { label: 'Mata Kanan', value: `${csRightLogCs.toFixed(2)} logCS` },
        { label: 'Mata Kiri', value: `${csLeftLogCs.toFixed(2)} logCS` },
      ]}
      chart={
        <BarComparisonChart
          title="Skor tes per mata"
          items={[
            { label: 'Mata Kanan', value: csRightLogCs, maxValue: 2.1, valueText: csRightLogCs.toFixed(2), colorClass: 'bg-sky-600' },
            { label: 'Mata Kiri', value: csLeftLogCs, maxValue: 2.1, valueText: csLeftLogCs.toFixed(2), colorClass: 'bg-navy-800' },
          ]}
        />
      }
      interpretation={csInterpretation}
      whenToSeeDoctor="Periksakan ke tenaga kesehatan mata jika penglihatan terasa berkabut, silau di malam hari, atau warna tampak berubah."
      shareableSummary={`Tes kontras huruf BantuSehat: Ka ${csRightLogCs.toFixed(2)} · Ki ${csLeftLogCs.toFixed(2)}`}
      saving={saving}
      saveError={saveError}
      onRetrySave={retrySaveContrast}
      onRetake={resetContrast}
      chatHandoff={{
        instrumentTab: 'contrast_sensitivity',
        instrumentLabel: 'Tes Kontras Huruf (Sensitivitas Kontras)',
        summary: `Ka ${csRightLogCs.toFixed(2)} logCS · Ki ${csLeftLogCs.toFixed(2)} logCS`,
        measurementId,
      }}
    />
  );
}
