'use client';

import { splitStim, type ReplayFrame, type ReplayStep, type TrailPoint } from '@/domain/early-detection/replay-sheet';
import { STROOP_COLORS } from '@/domain/services/cognitive-screening';
import { DigitPadStage, DigitShowStage } from '@/presentation/cognitive/stages/digit-stage';
import { PvtStage } from '@/presentation/cognitive/stages/pvt-stage';
import { RecallAnswerStage, RecallMathStage, RecallWordsStage } from '@/presentation/cognitive/stages/recall-stages';
import { SdmtStage } from '@/presentation/cognitive/stages/sdmt-stage';
import { StroopStage } from '@/presentation/cognitive/stages/stroop-stage';
import { TrailStage } from '@/presentation/cognitive/stages/trail-stage';

interface Props {
  steps: readonly ReplayStep[];
  nodes: readonly TrailPoint[];
  frame: ReplayFrame;
}

const DIGIT_SHOW_MS = 1000;

function mathSteps(steps: readonly ReplayStep[]): ReplayStep[] {
  return steps.filter((s) => splitStim(s.stim).kind === 'math');
}

function TrailFrame({ steps, nodes, frame }: Props) {
  const step = steps[frame.index]!;
  const upto = steps.slice(0, frame.index + (frame.answered ? 1 : 0));
  const done = upto.filter((s) => splitStim(s.stim).kind === 'trail' && s.ok).length;
  const wrong = frame.answered && step.ok === false ? step.resp : undefined;
  return (
    <div className="space-y-2">
      <p className="text-sm font-bold text-sky-700">Target berikutnya: {splitStim(step.stim).payload}</p>
      <TrailStage nodes={nodes} doneCount={done} wrongLabel={wrong} />
    </div>
  );
}

function RecallTextFrame({ steps, frame, kind }: Props & { kind: 'free' | 'pick' }) {
  const step = steps[frame.index]!;
  const freeStep = steps.find((s) => splitStim(s.stim).kind === 'free');
  const pickStep = steps.find((s) => splitStim(s.stim).kind === 'pick');
  const pool = (pickStep ? splitStim(pickStep.stim).payload : '').split('|').filter(Boolean);
  const none = (v?: string) => (!v || v === 'Tidak mengetik apa pun' || v === 'Tidak memilih' ? '' : v);
  const free = kind === 'free' ? (frame.answered ? none(step.resp) : '') : none(freeStep?.resp);
  const picked = kind === 'pick' && frame.answered ? none(step.resp).split('|').filter(Boolean) : [];
  return <RecallAnswerStage free={free} pool={pool} picked={picked} />;
}

function DigitsFrame({ step, frame }: { step: ReplayStep; frame: ReplayFrame }) {
  const digits = (splitStim(step.stim).payload.split('|')[1] ?? '').split(' ').filter(Boolean);
  const shown = Math.floor(frame.sinceStimMs / DIGIT_SHOW_MS);
  if (shown < digits.length) return <DigitShowStage digit={frame.sinceStimMs % DIGIT_SHOW_MS < 800 ? (digits[shown] ?? '') : ''} />;
  const typed = frame.answered && step.resp !== 'Kosong' ? (step.resp ?? '') : '';
  return <DigitPadStage value={typed} correct={frame.answered ? step.ok : undefined} />;
}

/** Layar tes asli (komponen yang sama dengan tes langsung) dimainkan dari data jawaban. */
export function ReplayStage(props: Props) {
  const { steps, frame } = props;
  const step = steps[frame.index];
  if (!step) return <p className="py-10 text-center text-sm text-text-muted">Tekan Putar untuk melihat tes sebagaimana dijalani pasien.</p>;
  const { kind, payload } = splitStim(step.stim);
  const answered = frame.answered;
  if (kind === 'pvt') {
    return <PvtStage state={frame.inGap ? 'wait' : 'go'} label={frame.inGap ? 'Menunggu lampu hijau...' : answered ? `Pasien menekan · ${step.rtMs ?? '—'} ms` : 'TEKAN SEKARANG!'} />;
  }
  if (kind === 'stroop') {
    const inkIdx = STROOP_COLORS.findIndex((c) => c.css === step.ink);
    const chosen = answered ? STROOP_COLORS.findIndex((c) => c.label === step.resp) : -1;
    return <StroopStage word={payload} inkCss={step.ink} correctIdx={inkIdx} chosenIdx={chosen >= 0 ? chosen : undefined} />;
  }
  if (kind === 'trail') return <TrailFrame {...props} />;
  if (kind === 'words') return <RecallWordsStage words={payload.split('|')} />;
  if (kind === 'math') {
    const [prompt = '', choices = ''] = payload.split('|');
    const all = mathSteps(steps);
    return (
      <RecallMathStage
        index={all.indexOf(step)}
        total={all.length}
        prompt={prompt}
        choices={choices.split(',').map(Number)}
        chosen={answered ? Number(step.resp) : undefined}
        correct={step.ok}
      />
    );
  }
  if (kind === 'free' || kind === 'pick') return <RecallTextFrame {...props} kind={kind} />;
  if (kind === 'digits') return <DigitsFrame step={step} frame={frame} />;
  if (kind === 'sdmt') return <SdmtStage symbol={payload} pressed={answered ? Number(step.resp) : undefined} correct={step.ok} />;
  return <p className="py-10 text-center text-3xl font-extrabold" style={step.ink ? { color: step.ink } : undefined}>{payload}</p>;
}
