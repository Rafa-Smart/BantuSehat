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
  getMeasurementId: () => string | undefined;
}

export function PureToneResultView({
  hwSummary,
  stereoCheck,
  effectiveHwReliability,
  hwSaving,
  hwSaveError,
  saveHwResult,
  startHwTest,
  getMeasurementId,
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
          ? `Konsistensi respons: ${hwSummary.catchTrialsTotal - hwSummary.catchFalsePositives}/${hwSummary.catchTrialsTotal} catch trial tepat`
          : 'Skala relatif tidak terkalibrasi (bukan dB HL)',
        ...(!stereoOk ? ['Cek stereo kanan belum terverifikasi'] : []),
      ];
      return (
        <ScreeningResultCard
          title="Hasil Indikatif Skrining Pendengaran"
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
              sublabel: hwSummary.asymmetricAlert ? 'Beda ≥12 dB rel' : 'Simetris relatif',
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
            `Hasil relatif; bukan audiometri. Kanan: ${hwSummary.rightHeardHz.length ? `${hwSummary.rightHeardHz.join(', ')} Hz` : 'tidak ada'} · ` +
            `Kiri: ${hwSummary.leftHeardHz.length ? `${hwSummary.leftHeardHz.join(', ')} Hz` : 'tidak ada'}.`
          }
          whenToSeeDoctor="Minta pemeriksaan tenaga kesehatan bila pendengaran turun mendadak/asimetris, ada nyeri/cairan, atau Anda tetap kesulitan memahami percakapan. Tes ini tidak menyingkirkan gangguan pendengaran."
          shareableSummary={`BantuSehat · Skrining Pendengaran Hughson-Westlake (Indikatif)\nKanan: ${hwSummary.rightHeardHz.length}/7 Hz | Kiri: ${hwSummary.leftHeardHz.length}/7 Hz | Reliabilitas: ${effectiveRel}`}
          saving={hwSaving}
          saveError={hwSaveError}
          onRetrySave={() => void saveHwResult(hwSummary)}
          onRetake={startHwTest}
          chatHandoff={{
            instrumentTab: 'hearing_screening',
            instrumentLabel: 'Skrining Pendengaran Nada Murni (HW)',
            summary: `Kanan ${hwSummary.rightHeardHz.length}/7 Hz · Kiri ${hwSummary.leftHeardHz.length}/7 Hz · Asimetri: ${hwSummary.asymmetricAlert ? 'Ya' : 'Tidak'}`,
            measurementId: getMeasurementId(),
          }}
        />
      );
}
