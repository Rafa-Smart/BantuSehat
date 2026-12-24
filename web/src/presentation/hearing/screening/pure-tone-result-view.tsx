'use client';

import {
  HEARING_FREQUENCIES_HZ,
  summarizeHearingOutcome,
  type HughsonWestlakeSummary,
} from '@/domain/services/hearing-screening';
import { AudiogramCurveChart } from '@/presentation/components/screening-charts';
import {
  ScreeningResultCard,
  type IndicativeStatus,
  type ReliabilityGrade,
} from '@/presentation/components/screening-flow-shell';
import type { StereoCheckState } from '../hearing-screening-helpers';

interface Props {
  hwSummary: HughsonWestlakeSummary;
  stereoCheck: StereoCheckState;
  effectiveHwReliability: (rawGrade: string) => ReliabilityGrade;
  hwSaving: boolean;
  hwSaveError: string | null;
  saveHwResult: (summary: HughsonWestlakeSummary) => Promise<void>;
  startHwTest: () => void;
  measurementId: string | undefined;
}

export function PureToneResultView({
  hwSummary,
  stereoCheck,
  effectiveHwReliability,
  hwSaving,
  hwSaveError,
  saveHwResult,
  startHwTest,
  measurementId,
}: Props) {
  const totalHeard = hwSummary.rightHeardHz.length + hwSummary.leftHeardHz.length;
  const effectiveRel = effectiveHwReliability(hwSummary.reliabilityGrade);
  const stereoOk = stereoCheck === 'right_ok';
  const hwStatus: IndicativeStatus =
    totalHeard === 14 && !hwSummary.asymmetricAlert && effectiveRel !== 'low'
      ? 'normal'
      : totalHeard >= 12 && !hwSummary.asymmetricAlert
        ? 'monitor'
        : 'consult';
  const relNotes = [
    hwSummary.catchTrialsTotal > 0
      ? `Jawaban konsisten: ${hwSummary.catchTrialsTotal - hwSummary.catchFalsePositives}/${hwSummary.catchTrialsTotal} percobaan hening dijawab benar`
      : 'Volume perangkat, tidak diukur alat (bukan dB HL)',
    ...(!stereoOk ? ['Earphone kanan belum dicek'] : []),
  ];
  return (
    <ScreeningResultCard
      title="Hasil Tes Nada Pendengaran (Perkiraan Awal)"
      status={hwStatus}
      reliability={effectiveRel}
      reliabilityNote={relNotes.join(' · ')}
      metrics={[
        {
          label: 'Telinga Kanan',
          value: `${hwSummary.rightHeardHz.length}/7 Hz`,
          sublabel: '250–8000 Hz',
          tone: 'rose',
        },
        {
          label: 'Telinga Kiri',
          value: `${hwSummary.leftHeardHz.length}/7 Hz`,
          sublabel: '250–8000 Hz',
          tone: 'navy',
        },
        {
          label: 'Keseimbangan',
          value: hwSummary.asymmetricAlert ? 'Asimetris' : 'Seimbang',
          sublabel: hwSummary.asymmetricAlert ? 'Beda ≥12 dB rel' : 'Kiri-kanan seimbang',
          tone: hwSummary.asymmetricAlert ? 'rose' : 'green',
        },
      ]}
      chart={
        <AudiogramCurveChart
          frequenciesHz={HEARING_FREQUENCIES_HZ}
          rightRelDb={hwSummary.rightThresholdRelDb}
          leftRelDb={hwSummary.leftThresholdRelDb}
        />
      }
      interpretation={
        `${summarizeHearingOutcome(hwSummary.rightHeardHz, hwSummary.leftHeardHz, hwSummary.asymmetricAlert)} ` +
        `Hasil perkiraan; bukan tes pendengaran resmi. Kanan: ${hwSummary.rightHeardHz.length ? `${hwSummary.rightHeardHz.join(', ')} Hz` : 'tidak ada'} · ` +
        `Kiri: ${hwSummary.leftHeardHz.length ? `${hwSummary.leftHeardHz.join(', ')} Hz` : 'tidak ada'}.`
      }
      whenToSeeDoctor="Periksakan ke tenaga kesehatan bila pendengaran turun mendadak atau hanya di satu sisi, telinga nyeri/keluar cairan, atau Anda tetap sulit memahami percakapan. Tes ini tidak bisa memastikan pendengaran Anda normal."
      shareableSummary={`BantuSehat · Tes Nada Pendengaran (Perkiraan Awal)\nKanan: ${hwSummary.rightHeardHz.length}/7 Hz | Kiri: ${hwSummary.leftHeardHz.length}/7 Hz | Konsistensi: ${effectiveRel}`}
      saving={hwSaving}
      saveError={hwSaveError}
      onRetrySave={() => void saveHwResult(hwSummary)}
      onRetake={startHwTest}
      chatHandoff={{
        instrumentTab: 'hearing_screening',
        instrumentLabel: 'Tes Nada Pendengaran',
        summary: `Kanan ${hwSummary.rightHeardHz.length}/7 Hz · Kiri ${hwSummary.leftHeardHz.length}/7 Hz · Beda kiri-kanan: ${hwSummary.asymmetricAlert ? 'Ya' : 'Tidak'}`,
        measurementId,
      }}
    />
  );
}
