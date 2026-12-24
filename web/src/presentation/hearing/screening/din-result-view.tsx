'use client';

import type { DinSummary } from '@/domain/services/digits-in-noise';
import { SparklineTrendChart } from '@/presentation/components/screening-charts';
import { ScreeningResultCard, type IndicativeStatus } from '@/presentation/components/screening-flow-shell';

interface Props {
  dinSummary: DinSummary;
  dinSaving: boolean;
  dinSaveError: string | null;
  saveDinResult: (summary: DinSummary) => Promise<void>;
  startDinTest: () => void;
  measurementId: string | undefined;
}

export function DinResultView({ dinSummary, dinSaving, dinSaveError, saveDinResult, startDinTest, measurementId }: Props) {
  const dinStatus: IndicativeStatus =
    dinSummary.band === 'good'
      ? 'normal'
      : dinSummary.band === 'monitor'
        ? 'monitor'
        : 'consult';
  const dinTone: 'green' | 'amber' | 'rose' =
    dinSummary.band === 'good'
      ? 'green'
      : dinSummary.band === 'monitor'
        ? 'amber'
        : 'rose';
  return (
    <ScreeningResultCard
      title="Hasil Tes Angka dalam Bising (Perkiraan Awal)"
      status={dinStatus}
      reliability="medium"
      reliabilityNote={`${dinSummary.trials} triplet selesai · konsistensi sesi bukan bukti akurasi`}
      metrics={[
        {
          label: 'Skor aplikasi (bukan nilai acuan medis)',
          value: `${dinSummary.indicativeScore0To100}/100`,
          sublabel: 'Batas dengar angka (SRT-50)',
          tone: dinTone,
        },
        {
          label: 'SRT-50 Relatif',
          value: `${dinSummary.srtRelDb} dB`,
          sublabel: 'Skala aplikasi; bukan satuan resmi (dB HL)',
        },
        {
          label: 'Set Benar',
          value: `${dinSummary.correctTriplets}/${dinSummary.trials}`,
          sublabel: '3 angka tepat',
        },
      ]}
      chart={
        <SparklineTrendChart
          title="Perubahan Tingkat Bising per Set (12 Set)"
          values={dinSummary.snrTrajectory}
          unit="dB rel"
        />
      }
      interpretation={
        dinSummary.band === 'good'
          ? `Pada 12 set angka ini, Anda masih bisa menangkap angka saat bising ${dinSummary.srtRelDb} dB lebih keras/pelan dari angka (SNR). Tes ini belum teruji dan tidak bisa memastikan pendengaran Anda normal.`
          : dinSummary.band === 'monitor'
            ? `Anda masih bisa menangkap angka saat bising ${dinSummary.srtRelDb} dB lebih keras/pelan dari angka (SNR). Ulangi hanya untuk perbandingan pribadi; ini bukan tes pendengaran resmi.`
            : `Anda baru bisa menangkap angka saat bising ${dinSummary.srtRelDb} dB lebih keras/pelan dari angka (SNR). Sebaiknya periksakan pendengaran (audiologi), terutama bila ada keluhan.`
      }
      whenToSeeDoctor="Bila Anda sering sulit menangkap percakapan, atau pendengaran turun mendadak atau hanya di satu sisi, periksakan ke tenaga kesehatan. Hasil ini tidak bisa memastikan pendengaran Anda normal."
      shareableSummary={`BantuSehat · Tes Angka dalam Bising (tes awal)\nBatas dengar angka (SRT): ${dinSummary.srtRelDb} dB rel | ${dinSummary.trials} set. Bukan tes pendengaran resmi.`}
      saving={dinSaving}
      saveError={dinSaveError}
      onRetrySave={() => void saveDinResult(dinSummary)}
      onRetake={startDinTest}
      chatHandoff={{
        instrumentTab: 'digits_in_noise',
        instrumentLabel: 'Tes Angka dalam Bising',
        summary: `Skor ${dinSummary.indicativeScore0To100}/100 · SRT-50 ${dinSummary.srtRelDb} dB rel (${dinSummary.correctTriplets}/${dinSummary.trials})`,
        measurementId,
      }}
    />
  );
}
