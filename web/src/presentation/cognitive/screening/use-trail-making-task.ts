'use client';

import { buildTrailAnswerSheet, type TrailTap } from '@/domain/early-detection/cognitive-answer-sheets';
import { useRef, useState } from 'react';
import {
  TMT_A_SEQ_15,
  TMT_B_SEQ_16,
  generateSpatialTrailNodes,
  type SpatialTrailNode,
} from '@/domain/services/cognitive-screening';
import { scoreTrailMaking, trailElapsedMs } from '@/domain/services/cognitive-task-scoring';
import { nowMs, randomSeed } from '../cognitive-screening-helpers';
import { trailResultView } from './cognitive-result-views';
import type { CognitiveTaskDeps } from './use-cognitive-session';

/** 3 & 4. 2D Spatial TMT-A & TMT-B. */
export function useTrailMakingTask({ stopAllTasks, setResultView, saveCognitiveResult }: CognitiveTaskDeps) {
  const [tmtActive, setTmtActive] = useState(false);
  const [tmtPractice, setTmtPractice] = useState(false);
  const [tmtIsPartB, setTmtIsPartB] = useState(false);
  const [tmtTargetSeq, setTmtTargetSeq] = useState<readonly string[]>([]);
  const [tmtNodes, setTmtNodes] = useState<SpatialTrailNode[]>([]);
  const [tmtNextIdx, setTmtNextIdx] = useState(0);
  const [tmtErrors, setTmtErrors] = useState(0);
  const tmtStartRef = useRef<number>(0);
  const tmtLastTapRef = useRef<number>(0);
  const tmtMaxHesitationRef = useRef<number>(0);
  const tmtLogRef = useRef<TrailTap[]>([]);
  const lastTmtAMsRef = useRef<number | null>(null);

  const startTmt = (isPartB: boolean, practice = false) => {
    stopAllTasks();
    const seq = practice
      ? isPartB
        ? (['1', 'A', '2', 'B'] as const)
        : (['1', '2', '3', '4'] as const)
      : isPartB
        ? TMT_B_SEQ_16
        : TMT_A_SEQ_15;
    setTmtActive(true);
    setTmtPractice(practice);
    setTmtIsPartB(isPartB);
    setTmtTargetSeq(seq);
    setTmtNodes(generateSpatialTrailNodes(seq, randomSeed()));
    setTmtNextIdx(0);
    setTmtErrors(0);
    const startTs = nowMs();
    tmtStartRef.current = startTs;
    tmtLastTapRef.current = startTs;
    tmtMaxHesitationRef.current = 0;
    tmtLogRef.current = [];
    setResultView(null);
  };

  const tapTmtNode = async (label: string) => {
    if (!tmtActive || tmtNextIdx >= tmtTargetSeq.length) return;
    const expected = tmtTargetSeq[tmtNextIdx] ?? '';
    if (label !== expected) {
      setTmtErrors((e) => e + 1);
      if (!tmtPractice) tmtLogRef.current.push({ expected, tapped: label, sinceLastMs: nowMs() - tmtLastTapRef.current });
      return;
    }
    const now = nowMs();
    const delta = now - tmtLastTapRef.current;
    if (delta > tmtMaxHesitationRef.current) tmtMaxHesitationRef.current = delta;
    if (!tmtPractice) tmtLogRef.current.push({ expected, tapped: label, sinceLastMs: delta });
    tmtLastTapRef.current = now;

    if (tmtNextIdx + 1 < tmtTargetSeq.length) {
      setTmtNextIdx((i) => i + 1);
      return;
    }
    if (tmtPractice) {
      startTmt(tmtIsPartB, false);
      return;
    }

    const elapsedMs = trailElapsedMs(now, tmtStartRef.current);
    if (!tmtIsPartB) lastTmtAMsRef.current = elapsedMs;
    const score = scoreTrailMaking(elapsedMs, tmtIsPartB, lastTmtAMsRef.current, tmtErrors);
    const maxH = tmtMaxHesitationRef.current;
    setTmtActive(false);

    await saveCognitiveResult(
      tmtIsPartB ? 'tmt_b' : 'trail',
      {
        completion_ms: elapsedMs,
        errors: tmtErrors,
        items: tmtTargetSeq.length,
        answer_sheet: buildTrailAnswerSheet(tmtLogRef.current, tmtNodes),
        max_hesitation_ms: maxH,
        ...(score.ratioBA != null ? { tmt_b_to_a_ratio: score.ratioBA } : {}),
      },
      score.rel,
      trailResultView(score, tmtIsPartB, elapsedMs, maxH, tmtErrors, tmtTargetSeq.length),
    );
  };

  return {
    tmtActive,
    setTmtActive,
    tmtPractice,
    tmtIsPartB,
    tmtTargetSeq,
    tmtNodes,
    tmtNextIdx,
    tmtErrors,
    startTmt,
    tapTmtNode,
  };
}

export type TrailMakingTask = ReturnType<typeof useTrailMakingTask>;
