'use client';

import { ScreeningResultCard, type IndicativeStatus } from '@/presentation/components/screening-flow-shell';
import type { ThiEvaluation } from './thi-subscale-chart';
import { ThiSubscaleChart } from './thi-subscale-chart';
import type { TinnitusEar } from './hearing-types';

interface Props {
  hasTinnitus: boolean;
  thiEval: ThiEvaluation;
  tinnitusEar: TinnitusEar;
  tinnitusPitchHz: number;
  tinnitusSaving: boolean;
  tinnitusSaveError: string | null;
  saveTinnitus: () => Promise<void>;
  retakeTinnitus: () => void;
  measurementId: string | undefined;
}

export function TinnitusResultView({
  hasTinnitus,
  thiEval,
  tinnitusEar,
  tinnitusPitchHz,
  tinnitusSaving,
  tinnitusSaveError,
  saveTinnitus,
  retakeTinnitus,
  measurementId,
}: Props) {
  const tinStatus: IndicativeStatus =
    !hasTinnitus || thiEval.grade <= 1
      ? 'normal'
      : thiEval.grade === 2
        ? 'monitor'
        : 'consult';
  const earLabel =
    tinnitusEar === 'right' ? 'Kanan' : tinnitusEar === 'left' ? 'Kiri' : 'Keduanya';
  return (
    <ScreeningResultCard
      title="Hasil Tes Telinga Berdenging (Tinnitus)"
      status={tinStatus}
      reliability="high"
      reliabilityNote={
        hasTinnitus
          ? '25/25 pertanyaan terjawab (THI-25 FKUI-RSCM)'
          : 'Anda tidak melaporkan dengingan'
      }
      metrics={[
        {
          label: 'Telinga Berdenging',
          value: hasTinnitus ? `Ada (${earLabel})` : 'Tidak Ada',
          sublabel: hasTinnitus ? `Nada ~${tinnitusPitchHz} Hz` : 'Tidak ada keluhan',
          tone: tinStatus === 'normal' ? 'green' : tinStatus === 'monitor' ? 'amber' : 'rose',
        },
        {
          label: 'Skor Dampak (THI-25)',
          value: hasTinnitus ? `${thiEval.totalScore}/100` : '0/100',
          sublabel: hasTinnitus ? thiEval.gradeLabel : 'Tidak ada dampak',
        },
      ]}
      chart={
        hasTinnitus ? (
          <ThiSubscaleChart thiEval={thiEval} />
        ) : undefined
      }
      interpretation={
        !hasTinnitus
          ? 'Anda melaporkan telinga tidak berdenging (tinnitus). Bila suatu saat muncul dengingan yang menetap atau mendadak, periksakan lebih lanjut.'
          : `Telinga berdenging dicatat pada telinga ${earLabel} dengan perkiraan nada ${tinnitusPitchHz} Hz. Skor dampak (THI-25): ${thiEval.totalScore}/100 (${thiEval.gradeLabel}). ${thiEval.summary}`
      }
      whenToSeeDoctor="Segera periksakan ke dokter THT (telinga, hidung, tenggorok) bila dengingan hanya di satu telinga, berdenyut mengikuti detak nadi, atau disertai pendengaran menurun dan pusing berputar."
      shareableSummary={
        hasTinnitus
          ? `BantuSehat · Tes telinga berdenging (THI-25): ${thiEval.totalScore}/100 (${thiEval.gradeLabel}), ~${tinnitusPitchHz} Hz, sisi ${earLabel}.`
          : 'BantuSehat · Tes telinga berdenging: tidak ada keluhan.'
      }
      saving={tinnitusSaving}
      saveError={tinnitusSaveError}
      onRetrySave={() => void saveTinnitus()}
      onRetake={retakeTinnitus}
      chatHandoff={{
        instrumentTab: 'tinnitus_screening',
        instrumentLabel: 'Tes Telinga Berdenging (THI-25)',
        summary: hasTinnitus
          ? `~${tinnitusPitchHz} Hz (${earLabel}) · THI-25 ${thiEval.totalScore}/100 (${thiEval.gradeLabel})`
          : 'Tidak ada dengingan',
        measurementId,
      }}
    />
  );
}
