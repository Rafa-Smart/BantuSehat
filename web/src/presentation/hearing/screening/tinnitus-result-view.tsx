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
  getMeasurementId: () => string | undefined;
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
  getMeasurementId,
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
          title="Hasil Skrining Tinnitus & THI-25"
          status={tinStatus}
          reliability="high"
          reliabilityNote={
            hasTinnitus
              ? '25/25 butir THI-25 FKUI-RSCM lengkap'
              : 'Laporan tidak ada keluhan tinnitus'
          }
          metrics={[
            {
              label: 'Keluhan Tinnitus',
              value: hasTinnitus ? `Ada (${earLabel})` : 'Tidak Ada',
              sublabel: hasTinnitus ? `Nada ~${tinnitusPitchHz} Hz` : 'Skrining negatif',
              tone: tinStatus === 'normal' ? 'green' : tinStatus === 'monitor' ? 'amber' : 'rose',
            },
            {
              label: 'Skor THI-25',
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
              ? 'Anda melaporkan tidak mengalami keluhan telinga berdenging (tinnitus). Bila suatu saat muncul dengingan menetap atau mendadak, lakukan evaluasi lebih lanjut.'
              : `Keluhan tinnitus dicatat pada telinga ${earLabel} dengan estimasi nada ${tinnitusPitchHz} Hz. Skor THI-25: ${thiEval.totalScore}/100 (${thiEval.gradeLabel}). ${thiEval.summary}`
          }
          whenToSeeDoctor="Segera konsultasi ke dokter THT-KL bila tinnitus hanya terdengar di satu telinga, berdenyut mengikuti detak nadi, atau disertai penurunan pendengaran dan pusing berputar."
          shareableSummary={
            hasTinnitus
              ? `BantuSehat · Skrining Tinnitus THI-25: ${thiEval.totalScore}/100 (${thiEval.gradeLabel}), ~${tinnitusPitchHz} Hz, sisi ${earLabel}.`
              : 'BantuSehat · Skrining Tinnitus: Tidak ada keluhan berdenging.'
          }
          saving={tinnitusSaving}
          saveError={tinnitusSaveError}
          onRetrySave={() => void saveTinnitus()}
          onRetake={retakeTinnitus}
          chatHandoff={{
            instrumentTab: 'tinnitus_screening',
            instrumentLabel: 'Skrining Tinnitus & THI-25',
            summary: hasTinnitus
              ? `~${tinnitusPitchHz} Hz (${earLabel}) · THI-25 ${thiEval.totalScore}/100 (${thiEval.gradeLabel})`
              : 'Tidak ada keluhan tinnitus',
            measurementId: getMeasurementId(),
          }}
        />
      );
}
