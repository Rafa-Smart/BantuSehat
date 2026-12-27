'use client';

import type { ReactNode } from 'react';
import { GUIDED_BRIEFS, isReadyPhase, phaseSide, type GuidedTestId } from '@/domain/early-detection/guided-steps';
import type { TestGuideId } from '@/domain/early-detection/test-guides';
import { GuidedGate, GuidedIntro } from './guided-gate';
import { GuidedProgress } from './guided-progress';
import type { GuidedPhaseState } from './use-guided-phase';

interface Props {
  test: GuidedTestId;
  guideId: TestGuideId;
  guided: GuidedPhaseState;
  /** Isi tambahan di layar pembuka (mis. kalibrasi layar). */
  introExtra?: ReactNode;
  startLabel?: string;
  /** Layar tes untuk sisi yang sedang berjalan. */
  active: ReactNode;
  /** Layar hasil setelah kedua sisi selesai. */
  result: ReactNode;
}

/** Alur satu tes per mata/tangan: panduan → siap → sisi kanan → siap → sisi kiri → hasil, dijalankan sistem. */
export function GuidedEyeTest({ test, guideId, guided, introExtra, startLabel, active, result }: Props) {
  const { phase } = guided;
  return (
    <div className="space-y-4">
      <GuidedProgress kind={GUIDED_BRIEFS[test].kind} phase={phase} />
      {phase === 'intro' ? (
        <GuidedIntro test={test} guideId={guideId} startLabel={startLabel} onStart={guided.advance}>{introExtra}</GuidedIntro>
      ) : isReadyPhase(phase) ? (
        <GuidedGate test={test} side={phaseSide(phase) ?? 'right'} onReady={guided.advance} />
      ) : phase === 'done' ? (
        result
      ) : (
        active
      )}
    </div>
  );
}
