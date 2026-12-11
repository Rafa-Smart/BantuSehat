'use client';

import type { Dispatch, SetStateAction } from 'react';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import type { PlayToneFn, TinnitusEar } from './hearing-types';
import { ThiQuestionnaireSection } from './thi-questionnaire-section';
import type { ThiEvaluation } from './thi-subscale-chart';
import { TinnitusPitchSection } from './tinnitus-pitch-section';

interface Props {
  hasTinnitus: boolean;
  setHasTinnitus: (value: boolean) => void;
  tinnitusPitchHz: number;
  setTinnitusPitchHz: (hz: number) => void;
  tinnitusEar: TinnitusEar;
  setTinnitusEar: (ear: TinnitusEar) => void;
  playTone: PlayToneFn;
  thiPage: number;
  setThiPage: Dispatch<SetStateAction<number>>;
  thiAnswers: Record<number, number>;
  setThiAnswers: Dispatch<SetStateAction<Record<number, number>>>;
  answeredCount: number;
  thiEval: ThiEvaluation;
  tinnitusSaving: boolean;
  tinnitusStatus: string | null;
  saveTinnitus: () => Promise<void>;
}

export function TinnitusFormView(props: Props) {
  const { hasTinnitus, setHasTinnitus, answeredCount, tinnitusSaving, tinnitusStatus, saveTinnitus } = props;
  return (
    <FrostedGlassCard padding="p-6" className="space-y-4">
      <h2 className="text-lg font-bold text-navy-800">
        Skrining Tinnitus &amp; Kuesioner THI-25 (FKUI-RSCM)
      </h2>
      <label className="flex items-center gap-2 text-sm font-medium text-navy-800">
        <input
          type="checkbox"
          checked={hasTinnitus}
          onChange={(e) => setHasTinnitus(e.target.checked)}
          className="rounded border-slate-300"
        />
        <span>Mengalami telinga berdenging (tinnitus)</span>
      </label>

      {hasTinnitus ? (
        <div className="space-y-4 border-t border-slate-200 pt-4">
          <TinnitusPitchSection
            tinnitusPitchHz={props.tinnitusPitchHz}
            setTinnitusPitchHz={props.setTinnitusPitchHz}
            tinnitusEar={props.tinnitusEar}
            setTinnitusEar={props.setTinnitusEar}
            playTone={props.playTone}
          />
          <ThiQuestionnaireSection
            thiPage={props.thiPage}
            setThiPage={props.setThiPage}
            thiAnswers={props.thiAnswers}
            setThiAnswers={props.setThiAnswers}
            answeredCount={answeredCount}
            thiEval={props.thiEval}
          />
        </div>
      ) : null}

      <button
        type="button"
        disabled={tinnitusSaving || (hasTinnitus && answeredCount < 25)}
        onClick={() => void saveTinnitus()}
        className="rounded-xl bg-sky-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-50"
      >
        {hasTinnitus && answeredCount < 25
          ? `Lengkapi 25 Butir (${answeredCount}/25)`
          : 'Simpan & Lihat Hasil Tinnitus'}
      </button>
      {tinnitusStatus ? <p className="text-xs text-text-muted">{tinnitusStatus}</p> : null}
    </FrostedGlassCard>
  );
}
