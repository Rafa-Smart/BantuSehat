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
  getMeasurementId: () => string | undefined;
}

export function DinResultView({ dinSummary, dinSaving, dinSaveError, saveDinResult, startDinTest, getMeasurementId }: Props) {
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
          title="Hasil Indikatif Digits-in-Noise (DIN)"
          status={dinStatus}
          reliability="medium"
          reliabilityNote={`${dinSummary.trials} triplet selesai · konsistensi sesi bukan bukti akurasi`}
          metrics={[
            {
              label: 'Skor internal aplikasi (bukan norma klinis)',
              value: `${dinSummary.indicativeScore0To100}/100`,
              sublabel: 'Berbasis SRT-50',
              tone: dinTone,
            },
            {
              label: 'SRT-50 Relatif',
              value: `${dinSummary.srtRelDb} dB`,
              sublabel: 'Skala aplikasi; bukan dB HL atau norma audiometri',
            },
            {
              label: 'Triplet Benar',
              value: `${dinSummary.correctTriplets}/${dinSummary.trials}`,
              sublabel: '3 angka tepat',
            },
          ]}
          chart={
            <SparklineTrendChart
              title="Lintasan Adaptif SNR (12 Triplet)"
              values={dinSummary.snrTrajectory}
              unit="dB rel"
            />
          }
          interpretation={
            dinSummary.band === 'good'
              ? `Respons pada tugas 12 triplet ini berada di rentang SNR relatif ${dinSummary.srtRelDb} dB. Tugas belum tervalidasi dan hasil ini tidak menyingkirkan gangguan pendengaran.`
              : dinSummary.band === 'monitor'
                ? `Respons pada tugas ini berada di rentang SNR relatif ${dinSummary.srtRelDb} dB. Ulangi hanya sebagai perbandingan pribadi; hasil bukan audiometri.`
                : `Respons pada tugas ini memerlukan SNR relatif ${dinSummary.srtRelDb} dB. Pertimbangkan pemeriksaan audiologi, terutama bila ada keluhan.`
          }
          whenToSeeDoctor="Bila Anda sering kesulitan menangkap percakapan, atau pendengaran turun mendadak/asimetris, minta pemeriksaan tenaga kesehatan. Hasil ini tidak menyingkirkan gangguan pendengaran."
          shareableSummary={`BantuSehat · Tugas Digits-in-Noise eksploratif\nSRT relatif aplikasi: ${dinSummary.srtRelDb} dB rel | ${dinSummary.trials} triplet. Bukan hasil audiometri.`}
          saving={dinSaving}
          saveError={dinSaveError}
          onRetrySave={() => void saveDinResult(dinSummary)}
          onRetake={startDinTest}
          chatHandoff={{
            instrumentTab: 'digits_in_noise',
            instrumentLabel: 'Tes Digits-in-Noise (12 Triplet)',
            summary: `Skor ${dinSummary.indicativeScore0To100}/100 · SRT-50 ${dinSummary.srtRelDb} dB rel (${dinSummary.correctTriplets}/${dinSummary.trials})`,
            measurementId: getMeasurementId(),
          }}
        />
      );
}
