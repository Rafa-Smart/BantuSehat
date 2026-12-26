'use client';

import { HEARING_FREQUENCIES_HZ, type HughsonWestlakeSummary } from '@/domain/services/hearing-screening';
import { interpretHearing, type HearingConsistency } from '@/domain/services/hearing-interpretation';
import { AudiogramCurveChart } from '@/presentation/components/screening-charts';
import { ScreeningResultCard, type ReliabilityGrade } from '@/presentation/components/screening-flow-shell';
import type { StereoCheckState } from '../hearing-screening-helpers';

interface Props {
  hwSummary: HughsonWestlakeSummary;
  consistency: HearingConsistency | null;
  stereoCheck: StereoCheckState;
  effectiveHwReliability: (rawGrade: string) => ReliabilityGrade;
  hwSaving: boolean;
  hwSaveError: string | null;
  saveHwResult: (summary: HughsonWestlakeSummary) => Promise<void>;
  startHwTest: () => void;
  measurementId: string | undefined;
}

const LEVEL_LABEL = { normal: 'Baik', monitor: 'Perlu dipantau', consult: 'Perlu diperiksa' } as const;

export function PureToneResultView({
  hwSummary,
  consistency,
  stereoCheck,
  effectiveHwReliability,
  hwSaving,
  hwSaveError,
  saveHwResult,
  startHwTest,
  measurementId,
}: Props) {
  const result = interpretHearing(hwSummary, consistency);
  const [right, left] = result.ears;
  const reliability = effectiveHwReliability(hwSummary.reliabilityGrade);
  const reliabilityNotes = [
    hwSummary.catchTrialsTotal > 0
      ? `${hwSummary.catchTrialsTotal - hwSummary.catchFalsePositives} dari ${hwSummary.catchTrialsTotal} percobaan hening dijawab benar`
      : 'Tidak ada percobaan hening yang muncul',
    consistency ? (consistency.consistent ? 'Pengulangan 1000 Hz konsisten' : 'Pengulangan 1000 Hz berbeda') : null,
    stereoCheck !== 'right_ok' ? 'Earphone kanan belum dicek' : null,
  ].filter(Boolean);
  const text = [result.headline, ...result.ears.map((e) => e.text), ...result.notes].join('\n\n');
  return (
    <ScreeningResultCard
      title="Hasil Tes Nada Pendengaran"
      status={result.level}
      reliability={reliability}
      reliabilityNote={reliabilityNotes.join(' · ')}
      purpose="memeriksa apakah kedua telinga masih menangkap bunyi pelan, dari nada rendah sampai tinggi."
      metrics={[
        { label: 'Telinga Kanan', value: right ? LEVEL_LABEL[right.level] : '-', sublabel: `${hwSummary.rightHeardHz.length} dari 7 nada terdengar`, tone: 'rose' },
        { label: 'Telinga Kiri', value: left ? LEVEL_LABEL[left.level] : '-', sublabel: `${hwSummary.leftHeardHz.length} dari 7 nada terdengar`, tone: 'navy' },
        { label: 'Kiri dan Kanan', value: hwSummary.asymmetricAlert ? 'Berbeda' : 'Seimbang', sublabel: hwSummary.asymmetricAlert ? 'Ada selisih yang jelas' : 'Selisih kecil', tone: hwSummary.asymmetricAlert ? 'rose' : 'green' },
      ]}
      chart={<AudiogramCurveChart frequenciesHz={HEARING_FREQUENCIES_HZ} rightRelDb={hwSummary.rightThresholdRelDb} leftRelDb={hwSummary.leftThresholdRelDb} />}
      interpretation={text}
      whenToSeeDoctor="Periksakan ke dokter THT bila pendengaran turun mendadak, hanya di satu telinga, telinga nyeri atau keluar cairan, atau Anda sering minta orang mengulang ucapan. Tes ini tidak bisa memastikan pendengaran Anda normal."
      shareableSummary={`BantuSehat · Tes Nada Pendengaran\n${result.headline}\n${right?.text ?? ''}\n${left?.text ?? ''}`}
      saving={hwSaving}
      saveError={hwSaveError}
      onRetrySave={() => void saveHwResult(hwSummary)}
      onRetake={startHwTest}
      chatHandoff={{
        instrumentTab: 'hearing_screening',
        instrumentLabel: 'Tes Nada Pendengaran',
        summary: `${right?.text ?? ''} ${left?.text ?? ''}`.trim(),
        measurementId,
      }}
    />
  );
}
