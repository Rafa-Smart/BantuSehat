'use client';

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import {
  createUuidV4,
  deleteMeasurementRecord,
  listMeasurementRecords,
  saveMeasurementRecord,
  type MeasurementRecordDto,
} from '@/data/measurements/measurement-client';
import {
  CLOCK_RUBRIC_CRITERIA,
  DigitSpanEngine,
  RECALL_WORD_SETS,
  SDMT_SYMBOLS_9,
  STROOP_COLORS,
  TMT_A_SEQ_15,
  TMT_B_SEQ_16,
  analyzeClockDrawing,
  buildStroopTrials,
  computeIqrMs,
  computeMedianMs,
  generateSpatialTrailNodes,
  summarizeStroop,
  type ClockStrokePoint,
  type SpatialTrailNode,
  type StroopTrialSpec,
} from '@/domain/services/cognitive-screening';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import {
  BarComparisonChart,
  SparklineTrendChart,
} from '@/presentation/components/screening-charts';
import {
  ScreeningPracticeBanner,
  ScreeningResultCard,
  ScreeningStageStepper,
  type IndicativeStatus,
  type MethodologyReference,
  type ReliabilityGrade,
  type ScreeningMetricTile,
  type ScreeningStage,
} from '@/presentation/components/screening-flow-shell';

export { computeMedianMs };

type CognitiveTaskType =
  | 'reaction'
  | 'recall'
  | 'trail'
  | 'tmt_b'
  | 'stroop'
  | 'digit_span'
  | 'sdmt'
  | 'clock_drawing';

interface CognitiveResultView {
  title: string;
  status: IndicativeStatus;
  reliability: ReliabilityGrade;
  reliabilityNote: string;
  metrics: ScreeningMetricTile[];
  chart?: ReactNode;
  interpretation: string;
  shareableSummary: string;
}

const METHODOLOGY: MethodologyReference = {
  title: 'Suite Pemantauan Kognitif (8 Tugas Non-Diagnostik)',
  protocolSummary:
    'Mencakup PVT Reaksi (2 latihan + 10 trial, ISI 1,5–4,5 dtk), Memori Tertunda 5 kata (5 set acak + ' +
    '3 pengalih hitung + ingatan bebas & rekognisi), TMT-A 15 titik & TMT-B 16 titik pada kanvas 2D spasial, ' +
    'Stroop 24 trial seimbang (Netral/Kongruen/Inkongruen), tugas rentang digit maju/mundur, ' +
    'SDMT 9-simbol 90 detik, serta Digital Clock Drawing (kinematika + Rubrik Shulman 5-poin).',
  metricNotes:
    'Mengukur median & IQR waktu reaksi, rasio TMT-B/A, Stroop Interference Cost, ' +
    'panjang maksimum Digit Span Maju/Mundur, laju SDMT per 30 detik, serta sirkularitas & jeda menggambar jam.',
  citations: [
    'Dinges DF, Powell JW (1985). Psychomotor Vigilance Task (PVT).',
    'Reitan RM (1958). Trail Making Test A & B. | Golden CJ (1978). Stroop Color-Word Test.',
    'Wechsler D (2008). WAIS-IV Digit Span. | Smith A (1982). SDMT 90s. | Shulman KI (2000). CDT.',
  ],
  limitations:
    'Bukan instrumen Mini-Cog, MMSE, atau MoCA dan bukan alat diagnosis gangguan kognitif atau demensia.',
};

function nowMs(): number {
  return Date.now();
}

function randomInt(max: number): number {
  return Math.floor(Math.random() * max);
}

function randomSeed(): number {
  return Date.now() % 100000;
}

function shuffleStrings(items: readonly string[]): string[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const a = arr[i];
    const b = arr[j];
    if (a !== undefined && b !== undefined) {
      arr[i] = b;
      arr[j] = a;
    }
  }
  return arr;
}

export function CognitiveScreeningScreen() {
  const [selectedTask, setSelectedTask] = useState<CognitiveTaskType>('reaction');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [ageBracket, setAgeBracket] = useState<'18-29' | '30-44' | '45-59' | '60+'>('18-29');
  const [educationLevel, setEducationLevel] = useState<'dasar' | 'menengah' | 'tinggi'>('tinggi');

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [resultView, setResultView] = useState<CognitiveResultView | null>(null);
  const [history, setHistory] = useState<MeasurementRecordDto[] | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const lastSaveRef = useRef<{
    id: string;
    task: string;
    result: Record<string, unknown>;
    reliabilityGrade: ReliabilityGrade;
  } | null>(null);

  // 1. PVT Reaction (2 practice + 10 scored)
  const [pvtActive, setPvtActive] = useState(false);
  const [pvtPractice, setPvtPractice] = useState(false);
  const [pvtPracticeDone, setPvtPracticeDone] = useState(0);
  const [pvtReady, setPvtReady] = useState(false);
  const [pvtTooEarly, setPvtTooEarly] = useState(false);
  const [pvtSamples, setPvtSamples] = useState<number[]>([]);
  const [pvtFalseStarts, setPvtFalseStarts] = useState(0);
  const pvtStimulusAtRef = useRef<number>(0);
  const pvtTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 2. 5-Word Delayed Recall
  const [recallSetIdx, setRecallSetIdx] = useState(0);
  const [recallStep, setRecallStep] = useState<0 | 1 | 2 | 3>(0);
  const [recallMathIdx, setRecallMathIdx] = useState(0);
  const [recallMathCorrect, setRecallMathCorrect] = useState(0);
  const [freeRecallInput, setFreeRecallInput] = useState('');
  const [pickedWords, setPickedWords] = useState<string[]>([]);
  const [recognitionPool, setRecognitionPool] = useState<string[]>([]);

  // 3 & 4. 2D Spatial TMT-A & TMT-B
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
  const lastTmtAMsRef = useRef<number | null>(null);

  // 5. Stroop (3 practice + 24 balanced)
  const [stroopActive, setStroopActive] = useState(false);
  const [stroopPractice, setStroopPractice] = useState(false);
  const [stroopTrials, setStroopTrials] = useState<StroopTrialSpec[]>([]);
  const [stroopIdx, setStroopIdx] = useState(0);
  const stroopShownAtRef = useRef<number>(0);
  const stroopNeutRef = useRef<number[]>([]);
  const stroopCongRef = useRef<number[]>([]);
  const stroopIncongRef = useRef<number[]>([]);
  const stroopCorrectRef = useRef<number>(0);

  // 6. WAIS Digit Span
  const [digitActive, setDigitActive] = useState(false);
  const digitEngineRef = useRef<DigitSpanEngine>(new DigitSpanEngine(33));
  const [digitView, setDigitView] = useState<{
    backward: boolean;
    currentLength: number;
    trialAtLength: number;
    currentSequence: string;
  }>({ backward: false, currentLength: 3, trialAtLength: 0, currentSequence: '' });
  const [digitShowing, setDigitShowing] = useState(false);
  const [digitRevealPos, setDigitRevealPos] = useState(-1);
  const [digitInput, setDigitInput] = useState('');
  const digitTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // 7. SDMT (9 symbols, 90s)
  const [sdmtActive, setSdmtActive] = useState(false);
  const [sdmtPractice, setSdmtPractice] = useState(false);
  const [sdmtPracticeDone, setSdmtPracticeDone] = useState(0);
  const [sdmtRemaining, setSdmtRemaining] = useState(90);
  const [sdmtCurrentIdx, setSdmtCurrentIdx] = useState(0);
  const [sdmtCorrect, setSdmtCorrect] = useState(0);
  const [sdmtAttempts, setSdmtAttempts] = useState(0);
  const sdmtCorrectRef = useRef(0);
  const sdmtAttemptsRef = useRef(0);
  const sdmtSegmentsRef = useRef<[number, number, number]>([0, 0, 0]);
  const sdmtTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // 8. Digital Clock Drawing
  const clockCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const clockStrokesRef = useRef<ClockStrokePoint[][]>([]);
  const clockDrawingRef = useRef(false);
  const [clockStrokeCount, setClockStrokeCount] = useState(0);
  const [clockRubric, setClockRubric] = useState<number[]>([]);

  useEffect(() => {
    let cancelled = false;
    listMeasurementRecords('cognitive_screening')
      .then((rows) => {
        if (!cancelled) setHistory(rows);
      })
      .catch(() => {
        // Offline or unauthenticated mount
      });
    return () => {
      cancelled = true;
      if (pvtTimerRef.current) clearTimeout(pvtTimerRef.current);
      if (digitTimerRef.current) clearInterval(digitTimerRef.current);
      if (sdmtTimerRef.current) clearInterval(sdmtTimerRef.current);
    };
  }, []);

  const stopAllTasks = () => {
    if (pvtTimerRef.current) clearTimeout(pvtTimerRef.current);
    if (digitTimerRef.current) clearInterval(digitTimerRef.current);
    if (sdmtTimerRef.current) clearInterval(sdmtTimerRef.current);
    setPvtActive(false);
    setRecallStep(0);
    setTmtActive(false);
    setStroopActive(false);
    setDigitActive(false);
    setSdmtActive(false);
  };

  const loadHistory = async () => {
    setHistoryError(null);
    try {
      const rows = await listMeasurementRecords('cognitive_screening');
      setHistory(rows);
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : 'Gagal memuat riwayat.');
    }
  };

  const handleDeleteHistory = async (id: string) => {
    try {
      await deleteMeasurementRecord(id);
      setHistory((prev) => (prev ? prev.filter((item) => item.id !== id) : prev));
    } catch {
      setHistoryError('Gagal menghapus riwayat.');
    }
  };

  const persistCognitivePayload = async (payload: {
    id: string;
    task: string;
    result: Record<string, unknown>;
    reliabilityGrade: ReliabilityGrade;
  }) => {
    try {
      await saveMeasurementRecord({
        id: payload.id,
        instrument_id: 'cognitive_screening',
        source_type: 'cognitive_task_response',
        measured_at: new Date().toISOString(),
        protocol_version: 'cognitive-non-diagnostic-2.0',
        algorithm_version: 'cognitive-suite-2.0',
        quality_status: 'indicative',
        result: { task: payload.task, ...payload.result },
        metadata: {
          platform: 'web',
          age_confirmed: ageConfirmed,
          age_bracket: ageBracket,
          education_level: educationLevel,
          reliability_grade: payload.reliabilityGrade,
          non_diagnostic: true,
        },
      });
      await loadHistory();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan hasil.');
    } finally {
      setSaving(false);
    }
  };

  const saveCognitiveResult = async (
    task: string,
    result: Record<string, unknown>,
    reliabilityGrade: ReliabilityGrade,
    view: CognitiveResultView,
  ) => {
    const payload = {
      id: createUuidV4(),
      task,
      result,
      reliabilityGrade,
    };
    lastSaveRef.current = payload;
    setSaving(true);
    setSaveError(null);
    setResultView(view);
    await persistCognitivePayload(payload);
  };

  const retrySaveLastResult = async () => {
    const payload = lastSaveRef.current;
    if (!payload) return;
    setSaving(true);
    setSaveError(null);
    await persistCognitivePayload(payload);
  };

  // ==================== 1. PVT REACTION ====================
  const schedulePvt = () => {
    if (pvtTimerRef.current) clearTimeout(pvtTimerRef.current);
    const delay = 1500 + randomInt(3000);
    pvtTimerRef.current = setTimeout(() => {
      pvtStimulusAtRef.current = nowMs();
      setPvtReady(true);
      setPvtTooEarly(false);
    }, delay);
  };

  const startPvt = (withPractice = true) => {
    stopAllTasks();
    setPvtActive(true);
    setPvtPractice(withPractice);
    setPvtPracticeDone(0);
    setPvtFalseStarts(0);
    setPvtReady(false);
    setPvtTooEarly(false);
    setPvtSamples([]);
    setResultView(null);
    schedulePvt();
  };

  const tapPvt = async () => {
    if (!pvtActive) return;
    if (!pvtReady) {
      setPvtTooEarly(true);
      if (!pvtPractice) setPvtFalseStarts((c) => c + 1);
      schedulePvt();
      return;
    }
    const rt = Math.min(3000, Math.max(100, nowMs() - pvtStimulusAtRef.current));
    if (pvtPractice) {
      const nextP = pvtPracticeDone + 1;
      setPvtPracticeDone(nextP);
      setPvtReady(false);
      if (nextP >= 2) setPvtPractice(false);
      schedulePvt();
      return;
    }
    const nextSamples = [...pvtSamples, rt];
    setPvtSamples(nextSamples);
    if (nextSamples.length < 10) {
      setPvtReady(false);
      schedulePvt();
      return;
    }
    if (pvtTimerRef.current) clearTimeout(pvtTimerRef.current);
    setPvtActive(false);
    setPvtReady(false);
    const median = computeMedianMs(nextSamples);
    const iqr = computeIqrMs(nextSamples);
    const lapses = nextSamples.filter((v) => v >= 500).length;
    const rel: ReliabilityGrade =
      pvtFalseStarts >= 3 ? 'low' : pvtFalseStarts > 0 ? 'medium' : 'high';
    await saveCognitiveResult(
      'reaction',
      {
        median_ms: median,
        iqr_ms: iqr,
        lapses,
        false_starts: pvtFalseStarts,
        trials: nextSamples.length,
        samples_ms: nextSamples,
      },
      rel,
      {
        title: 'Ringkasan PVT Waktu Reaksi',
        status: lapses >= 3 ? 'monitor' : 'normal',
        reliability: rel,
        reliabilityNote: `False start: ${pvtFalseStarts} · ISI acak 1,5–4,5 detik`,
        metrics: [
          { label: 'Median RT', value: `${median} ms`, sublabel: '10 percobaan' },
          { label: 'IQR', value: `${iqr} ms`, sublabel: 'Q3 − Q1' },
          { label: 'Lapse (≥500ms)', value: `${lapses}`, tone: lapses >= 3 ? 'amber' : 'green' },
        ],
        chart: (
          <SparklineTrendChart
            title="Tren Waktu Reaksi per Percobaan (ms)"
            values={nextSamples}
            unit="ms"
          />
        ),
        interpretation: `Median waktu reaksi ${median} ms dari 10 percobaan (${lapses} respons ≥500 ms, ${pvtFalseStarts} terlalu cepat). Pemantauan pribadi non-diagnostik.`,
        shareableSummary: `BantuSehat · PVT Reaksi: Median ${median} ms, IQR ${iqr} ms, Lapse ${lapses}/10`,
      },
    );
  };

  // ==================== 2. 5-WORD RECALL ====================
  const startRecall = () => {
    stopAllTasks();
    const idx = randomInt(RECALL_WORD_SETS.length);
    const set = RECALL_WORD_SETS[idx]!;
    setRecallSetIdx(idx);
    setRecallStep(1);
    setRecallMathIdx(0);
    setRecallMathCorrect(0);
    setFreeRecallInput('');
    setPickedWords([]);
    setRecognitionPool(shuffleStrings([...set.targets, ...set.distractors]));
    setResultView(null);
  };

  const answerRecallMath = (choice: number) => {
    const set = RECALL_WORD_SETS[recallSetIdx]!;
    const q = set.mathDistractors[recallMathIdx]!;
    if (choice === q.answer) setRecallMathCorrect((c) => c + 1);
    if (recallMathIdx + 1 < set.mathDistractors.length) {
      setRecallMathIdx((i) => i + 1);
    } else {
      setRecallStep(3);
    }
  };

  const finishRecall = async () => {
    const set = RECALL_WORD_SETS[recallSetIdx]!;
    const targetLower = new Set(set.targets.map((w) => w.toLowerCase()));
    const freeTokens = new Set(
      freeRecallInput
        .toLowerCase()
        .split(/[\s,;.\n]+/)
        .filter(Boolean),
    );
    const freeHits = [...freeTokens].filter((t) => targetLower.has(t)).length;
    const recogHits = pickedWords.filter((w) => set.targets.includes(w)).length;
    const falseAlarms = pickedWords.filter((w) => !set.targets.includes(w)).length;
    const netRecognition = Math.max(0, recogHits - falseAlarms);
    const best = Math.max(freeHits, netRecognition);
    const rel: ReliabilityGrade =
      falseAlarms >= 2 ? 'low' : recallMathCorrect >= 2 ? 'high' : 'medium';

    setRecallStep(0);
    await saveCognitiveResult(
      'recall',
      {
        words_recalled: best,
        words_total: set.targets.length,
        free_recalled: freeHits,
        recognition_recalled: recogHits,
        false_alarms: falseAlarms,
        math_distractor_correct: recallMathCorrect,
        word_set_index: recallSetIdx,
      },
      rel,
      {
        title: 'Ringkasan Tugas Kognitif · Memori 5 Kata',
        status: best >= 4 ? 'normal' : best >= 3 ? 'monitor' : 'consult',
        reliability: rel,
        reliabilityNote: `Pengalih hitung tepat: ${recallMathCorrect}/3 · Pengecoh: ${falseAlarms} · Set #${recallSetIdx + 1}`,
        metrics: [
          { label: 'Ingatan Bebas', value: `${freeHits}/5`, sublabel: 'Ketik mandiri' },
          { label: 'Rekognisi Bersih', value: `${netRecognition}/5`, sublabel: `${recogHits} benar · ${falseAlarms} pengecoh` },
          { label: 'Skor Efektif', value: `${best}/5`, tone: best >= 4 ? 'green' : 'amber' },
        ],
        interpretation: `Mengingat ${best} dari 5 kata (${freeHits} ingatan bebas) setelah 3 soal pengalih perhatian. Bukan instrumen Mini-Cog dan bukan diagnosis.`,
        shareableSummary: `BantuSehat · Memori 5 Kata: Bebas ${freeHits}/5, Rekognisi ${recogHits}/5 (Pengecoh ${falseAlarms})`,
      },
    );
  };

  // ==================== 3 & 4. 2D SPATIAL TMT-A & B ====================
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
    setResultView(null);
  };

  const tapTmtNode = async (label: string) => {
    if (!tmtActive || tmtNextIdx >= tmtTargetSeq.length) return;
    if (label !== tmtTargetSeq[tmtNextIdx]) {
      setTmtErrors((e) => e + 1);
      return;
    }
    const now = nowMs();
    const delta = now - tmtLastTapRef.current;
    if (delta > tmtMaxHesitationRef.current) tmtMaxHesitationRef.current = delta;
    tmtLastTapRef.current = now;

    if (tmtNextIdx + 1 < tmtTargetSeq.length) {
      setTmtNextIdx((i) => i + 1);
      return;
    }
    if (tmtPractice) {
      startTmt(tmtIsPartB, false);
      return;
    }

    const elapsedMs = Math.min(300000, Math.max(1000, now - tmtStartRef.current));
    if (!tmtIsPartB) lastTmtAMsRef.current = elapsedMs;
    const ratioBA =
      tmtIsPartB && lastTmtAMsRef.current
        ? Number((elapsedMs / lastTmtAMsRef.current).toFixed(2))
        : null;
    const maxH = tmtMaxHesitationRef.current;
    setTmtActive(false);
    const rel: ReliabilityGrade = tmtErrors <= 4 ? 'high' : 'medium';
    const timeLimitMs = tmtIsPartB ? 150000 : 90000;
    const tmtNormal = tmtErrors <= 3 && elapsedMs <= timeLimitMs;

    await saveCognitiveResult(
      tmtIsPartB ? 'tmt_b' : 'trail',
      {
        completion_ms: elapsedMs,
        errors: tmtErrors,
        items: tmtTargetSeq.length,
        max_hesitation_ms: maxH,
        ...(ratioBA != null ? { tmt_b_to_a_ratio: ratioBA } : {}),
      },
      rel,
      {
        title: tmtIsPartB
          ? 'Ringkasan TMT-B Spasial (16 Titik)'
          : 'Ringkasan TMT-A Spasial (15 Titik)',
        status: tmtNormal ? 'normal' : 'monitor',
        reliability: rel,
        reliabilityNote: `Jeda terlama: ${(maxH / 1000).toFixed(1)} dtk`,
        metrics: [
          {
            label: 'Waktu Selesai',
            value: `${(elapsedMs / 1000).toFixed(1)} dtk`,
            sublabel: `${tmtTargetSeq.length} titik 2D`,
          },
          { label: 'Salah Ketuk', value: `${tmtErrors}`, tone: tmtErrors === 0 ? 'green' : 'amber' },
          ...(ratioBA != null
            ? [{ label: 'Rasio TMT-B/A', value: `${ratioBA}×`, sublabel: 'Fleksibilitas eksekutif' }]
            : []),
        ],
        interpretation: `${tmtIsPartB ? 'TMT-B (16 titik bergantian)' : 'TMT-A (15 titik berurutan)'} selesai dalam ${(elapsedMs / 1000).toFixed(1)} detik dengan ${tmtErrors} salah ketuk. Pemantauan non-diagnostik.`,
        shareableSummary: `BantuSehat · ${tmtIsPartB ? 'TMT-B' : 'TMT-A'} Spasial: ${(elapsedMs / 1000).toFixed(1)} dtk, ${tmtErrors} error`,
      },
    );
  };

  // ==================== 5. STROOP (3 PRACTICE + 24 BALANCED) ====================
  const startStroop = (withPractice = true) => {
    stopAllTasks();
    const seedVal = randomSeed();
    const trials = withPractice
      ? buildStroopTrials(seedVal, 1).slice(0, 3)
      : buildStroopTrials(seedVal, 8);
    setStroopActive(true);
    setStroopPractice(withPractice);
    setStroopTrials(trials);
    setStroopIdx(0);
    stroopShownAtRef.current = nowMs();
    stroopNeutRef.current = [];
    stroopCongRef.current = [];
    stroopIncongRef.current = [];
    stroopCorrectRef.current = 0;
    setResultView(null);
  };

  const answerStroop = async (chosenInk: number) => {
    const trial = stroopTrials[stroopIdx];
    if (!stroopActive || !trial) return;
    const rt = Math.min(4500, Math.max(120, nowMs() - stroopShownAtRef.current));
    if (!stroopPractice && chosenInk === trial.inkIndex) {
      stroopCorrectRef.current += 1;
      if (trial.condition === 'neutral') stroopNeutRef.current.push(rt);
      else if (trial.condition === 'congruent') stroopCongRef.current.push(rt);
      else stroopIncongRef.current.push(rt);
    }

    if (stroopIdx + 1 < stroopTrials.length) {
      setStroopIdx((i) => i + 1);
      stroopShownAtRef.current = nowMs();
      return;
    }
    if (stroopPractice) {
      startStroop(false);
      return;
    }

    setStroopActive(false);
    const summary = summarizeStroop(
      stroopNeutRef.current,
      stroopCongRef.current,
      stroopIncongRef.current,
      stroopCorrectRef.current,
      stroopTrials.length,
    );
    const maxBar = Math.max(
      1000,
      summary.neutralMedianMs,
      summary.congruentMedianMs,
      summary.incongruentMedianMs,
    );

    await saveCognitiveResult(
      'stroop',
      {
        neutral_median_ms: summary.neutralMedianMs,
        congruent_median_ms: summary.congruentMedianMs,
        incongruent_median_ms: summary.incongruentMedianMs,
        interference_ms: summary.interferenceMs,
        accuracy_pct: summary.accuracyPct,
        trials: stroopTrials.length,
      },
      summary.reliabilityGrade,
      {
        title: 'Ringkasan Tes Stroop (24 Trial)',
        status: summary.accuracyPct >= 75 ? 'normal' : 'monitor',
        reliability: summary.reliabilityGrade,
        reliabilityNote: `Akurasi ${summary.accuracyPct}% (8 Netral · 8 Kongruen · 8 Inkongruen)`,
        metrics: [
          {
            label: 'Biaya Interferensi',
            value: `${summary.interferenceMs >= 0 ? '+' : ''}${summary.interferenceMs} ms`,
            sublabel: 'Inkongruen − Kongruen',
          },
          { label: 'Akurasi', value: `${summary.accuracyPct}%` },
          { label: 'Median Inkongruen', value: `${summary.incongruentMedianMs} ms` },
        ],
        chart: (
          <BarComparisonChart
            title="Median Waktu Reaksi per Kondisi (ms)"
            items={[
              {
                label: 'Netral (XXXX)',
                value: summary.neutralMedianMs,
                maxValue: maxBar,
                valueText: `${summary.neutralMedianMs} ms`,
                colorClass: 'bg-sky-600',
              },
              {
                label: 'Kongruen',
                value: summary.congruentMedianMs,
                maxValue: maxBar,
                valueText: `${summary.congruentMedianMs} ms`,
                colorClass: 'bg-emerald-600',
              },
              {
                label: 'Inkongruen',
                value: summary.incongruentMedianMs,
                maxValue: maxBar,
                valueText: `${summary.incongruentMedianMs} ms`,
                colorClass: 'bg-rose-600',
              },
            ]}
          />
        ),
        interpretation: `Biaya interferensi Stroop sebesar ${summary.interferenceMs} ms dengan akurasi ${summary.accuracyPct}%. Pemantauan kontrol inhibisi non-diagnostik.`,
        shareableSummary: `BantuSehat · Stroop 24-Trial: Interferensi ${summary.interferenceMs} ms, Akurasi ${summary.accuracyPct}%`,
      },
    );
  };

  // ==================== 6. WAIS DIGIT SPAN ====================
  const syncDigitView = (engine: DigitSpanEngine) => {
    setDigitView({
      backward: engine.backward,
      currentLength: engine.currentLength,
      trialAtLength: engine.trialAtLength,
      currentSequence: engine.currentSequence,
    });
  };

  const playDigitSequence = (engine: DigitSpanEngine) => {
    if (digitTimerRef.current) clearInterval(digitTimerRef.current);
    syncDigitView(engine);
    setDigitShowing(true);
    setDigitRevealPos(0);
    setDigitInput('');
    const len = engine.currentSequence.length;
    let pos = 0;
    digitTimerRef.current = setInterval(() => {
      pos += 1;
      if (pos < len) {
        setDigitRevealPos(pos);
      } else {
        if (digitTimerRef.current) clearInterval(digitTimerRef.current);
        setDigitShowing(false);
        setDigitRevealPos(-1);
      }
    }, 950);
  };

  const startDigitSpan = () => {
    stopAllTasks();
    const engine = new DigitSpanEngine(randomSeed());
    digitEngineRef.current = engine;
    setDigitActive(true);
    setResultView(null);
    playDigitSequence(engine);
  };

  const submitDigitSpan = async () => {
    if (digitShowing || !digitInput) return;
    const engine = digitEngineRef.current;
    engine.submit(digitInput);
    setDigitInput('');
    if (engine.finished) {
      setDigitActive(false);
      const fwd = engine.maxForward;
      const bwd = engine.maxBackward;
      const pts = engine.totalPoints;
      await saveCognitiveResult(
        'digit_span',
        { max_forward: fwd, max_backward: bwd, total_points: pts },
        'high',
        {
          title: 'Ringkasan Tugas Rentang Digit',
          status: fwd >= 5 && bwd >= 3 ? 'normal' : 'monitor',
          reliability: 'high',
          reliabilityNote: 'Protokol 2 percobaan/panjang (stop 2/2 gagal)',
          metrics: [
            { label: 'Span Maju', value: `${fwd} digit`, sublabel: 'Memori jangka pendek' },
            { label: 'Span Mundur', value: `${bwd} digit`, sublabel: 'Memori kerja' },
            { label: 'Total Poin', value: `${pts}` },
          ],
          interpretation: `Rentang maksimum maju ${fwd} digit dan mundur ${bwd} digit (${pts} percobaan tepat). Pemantauan memori kerja non-diagnostik.`,
          shareableSummary: `BantuSehat · Digit Span: Maju ${fwd}, Mundur ${bwd} (${pts} poin)`,
        },
      );
    } else {
      playDigitSequence(engine);
    }
  };

  // ==================== 7. SDMT (9 SYMBOLS · 90s) ====================
  const finishSdmt = async () => {
    if (sdmtTimerRef.current) clearInterval(sdmtTimerRef.current);
    setSdmtActive(false);
    const correct = sdmtCorrectRef.current;
    const attempts = sdmtAttemptsRef.current;
    const segs = [...sdmtSegmentsRef.current];
    const acc = attempts > 0 ? Math.round((correct / attempts) * 100) : 0;
    const maxSeg = Math.max(10, ...segs);
    const rel: ReliabilityGrade =
      acc >= 75 ? 'high' : acc >= 50 ? 'medium' : 'low';

    await saveCognitiveResult(
      'sdmt',
      {
        correct_count: correct,
        attempts,
        accuracy_pct: acc,
        duration_sec: 90,
        segment_30s_counts: segs,
      },
      rel,
      {
        title: 'Ringkasan SDMT (9 Simbol · 90 Detik)',
        status: correct >= 35 && acc >= 75 ? 'normal' : 'monitor',
        reliability: rel,
        reliabilityNote: `Akurasi ${acc}% (${correct}/${attempts} dalam 90 dtk)`,
        metrics: [
          { label: 'Skor Benar', value: `${correct}`, sublabel: '90 detik' },
          { label: 'Akurasi', value: `${acc}%` },
          { label: 'Laju/Menit', value: `${Math.round((correct * 60) / 90)}/mnt` },
        ],
        chart: (
          <BarComparisonChart
            title="Kecepatan Pemrosesan per 30 Detik"
            items={[
              {
                label: '0–30 detik',
                value: segs[0] ?? 0,
                maxValue: maxSeg,
                valueText: `${segs[0] ?? 0} benar`,
                colorClass: 'bg-sky-600',
              },
              {
                label: '30–60 detik',
                value: segs[1] ?? 0,
                maxValue: maxSeg,
                valueText: `${segs[1] ?? 0} benar`,
                colorClass: 'bg-teal-600',
              },
              {
                label: '60–90 detik',
                value: segs[2] ?? 0,
                maxValue: maxSeg,
                valueText: `${segs[2] ?? 0} benar`,
                colorClass: 'bg-navy-800',
              },
            ]}
          />
        ),
        interpretation: `Berhasil mencocokkan ${correct} simbol benar dalam 90 detik (akurasi ${acc}%).`,
        shareableSummary: `BantuSehat · SDMT 90s: ${correct} benar (akurasi ${acc}%)`,
      },
    );
  };

  const startSdmt = (practice = false) => {
    stopAllTasks();
    setSdmtActive(true);
    setSdmtPractice(practice);
    setSdmtPracticeDone(0);
    setSdmtRemaining(90);
    setSdmtCurrentIdx(randomInt(SDMT_SYMBOLS_9.length));
    setSdmtCorrect(0);
    setSdmtAttempts(0);
    sdmtCorrectRef.current = 0;
    sdmtAttemptsRef.current = 0;
    sdmtSegmentsRef.current = [0, 0, 0];
    setResultView(null);

    if (!practice) {
      let rem = 90;
      sdmtTimerRef.current = setInterval(() => {
        rem -= 1;
        setSdmtRemaining(rem);
        if (rem <= 0) {
          void finishSdmt();
        }
      }, 1000);
    }
  };

  const answerSdmt = (digit1To9: number) => {
    if (!sdmtActive) return;
    if (sdmtPractice) {
      const nextP = sdmtPracticeDone + 1;
      setSdmtPracticeDone(nextP);
      if (nextP >= 6) {
        startSdmt(false);
      } else {
        setSdmtCurrentIdx(randomInt(SDMT_SYMBOLS_9.length));
      }
      return;
    }

    sdmtAttemptsRef.current += 1;
    setSdmtAttempts(sdmtAttemptsRef.current);
    if (digit1To9 === sdmtCurrentIdx + 1) {
      sdmtCorrectRef.current += 1;
      setSdmtCorrect(sdmtCorrectRef.current);
      const elapsed = 90 - sdmtRemaining;
      const seg = elapsed < 30 ? 0 : elapsed < 60 ? 1 : 2;
      sdmtSegmentsRef.current[seg] = (sdmtSegmentsRef.current[seg] ?? 0) + 1;
    }
    setSdmtCurrentIdx(randomInt(SDMT_SYMBOLS_9.length));
  };

  // ==================== 8. DIGITAL CLOCK DRAWING ====================
  const redrawClockCanvas = () => {
    const canvas = clockCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2, 10);
    ctx.lineTo(canvas.width / 2, canvas.height - 10);
    ctx.moveTo(10, canvas.height / 2);
    ctx.lineTo(canvas.width - 10, canvas.height / 2);
    ctx.stroke();

    ctx.strokeStyle = '#07394c';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const s of clockStrokesRef.current) {
      if (s.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(s[0]!.x, s[0]!.y);
      for (let i = 1; i < s.length; i += 1) {
        ctx.lineTo(s[i]!.x, s[i]!.y);
      }
      ctx.stroke();
    }
  };

  const handleClockPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * e.currentTarget.width;
    const y = ((e.clientY - rect.top) / rect.height) * e.currentTarget.height;
    clockDrawingRef.current = true;
    clockStrokesRef.current.push([{ x, y, timestampMs: nowMs() }]);
    setClockStrokeCount(clockStrokesRef.current.length);
    redrawClockCanvas();
  };

  const handleClockPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!clockDrawingRef.current || clockStrokesRef.current.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * e.currentTarget.width;
    const y = ((e.clientY - rect.top) / rect.height) * e.currentTarget.height;
    clockStrokesRef.current[clockStrokesRef.current.length - 1]!.push({
      x,
      y,
      timestampMs: nowMs(),
    });
    redrawClockCanvas();
  };

  const handleClockPointerUp = () => {
    clockDrawingRef.current = false;
  };

  const resetForRetake = () => {
    stopAllTasks();
    lastSaveRef.current = null;
    setResultView(null);
    setSaveError(null);
    setPickedWords([]);
    setFreeRecallInput('');
    if (selectedTask === 'clock_drawing') {
      clockStrokesRef.current = [];
      setClockStrokeCount(0);
      setClockRubric([]);
      redrawClockCanvas();
    }
  };

  const saveClockDrawing = async () => {
    if (clockStrokesRef.current.length === 0) return;
    const kin = analyzeClockDrawing(clockStrokesRef.current, 270);
    if (kin.strokeCount === 0) {
      setSaveError('Buat minimal satu goresan garis pada kanvas jam (bukan hanya ketukan titik).');
      return;
    }
    const rubricScore = clockRubric.length;
    const rel: ReliabilityGrade = kin.strokeCount >= 6 ? 'high' : 'medium';

    await saveCognitiveResult(
      'clock_drawing',
      {
        stroke_count: kin.strokeCount,
        completion_ms: kin.completionMs,
        ink_time_ratio: kin.inkTimeRatio,
        max_hesitation_ms: kin.maxHesitationMs,
        quadrant_coverage: kin.quadrantCoverage,
        contour_circularity: kin.contourCircularity,
        rubric_score: rubricScore,
      },
      rel,
      {
        title: 'Ringkasan Digital Clock Drawing',
        status: rubricScore >= 4 && kin.quadrantCoverage >= 4 ? 'normal' : 'monitor',
        reliability: rel,
        reliabilityNote: `Rubrik Shulman terverifikasi mandiri: ${rubricScore}/5`,
        metrics: [
          { label: 'Rubrik Shulman', value: `${rubricScore}/5` },
          {
            label: 'Sirkularitas',
            value: `${Math.round(kin.contourCircularity * 100)}%`,
            sublabel: 'Kontur lingkaran',
          },
          {
            label: 'Kuadran Terisi',
            value: `${kin.quadrantCoverage}/4`,
            sublabel: `${kin.strokeCount} goresan`,
          },
        ],
        interpretation: `Menggambar jam pukul 11:10 dengan ${kin.strokeCount} goresan dalam ${(kin.completionMs / 1000).toFixed(1)} detik (Rubrik ${rubricScore}/5, kuadran ${kin.quadrantCoverage}/4).`,
        shareableSummary: `BantuSehat · Digital Clock Drawing: Rubrik ${rubricScore}/5, Sirkularitas ${Math.round(kin.contourCircularity * 100)}%`,
      },
    );
  };

  const currentStage: ScreeningStage = resultView
    ? 'result'
    : pvtPractice || tmtPractice || stroopPractice || sdmtPractice
      ? 'practice'
      : pvtActive || recallStep > 0 || tmtActive || stroopActive || digitActive || sdmtActive
        ? 'active'
        : 'prepare';

  const currentRecallSet = RECALL_WORD_SETS[recallSetIdx]!;
  const currentStroop = stroopTrials[stroopIdx];

  return (
    <div className="mx-auto max-w-3xl space-y-5 py-4">
      <ScreeningStageStepper current={currentStage} methodology={METHODOLOGY} includePractice />

      <FrostedGlassCard padding="p-6" className="space-y-3">
        <h1 className="text-xl font-bold text-navy-800">
          Latihan &amp; Pemantauan Kognitif (Non-Diagnostik)
        </h1>
        <p className="text-sm leading-relaxed text-text-muted">
          Berisi 8 tugas kognitif mandiri: PVT reaksi, memori 5 kata, TMT-A &amp; TMT-B spasial 2D,
          Stroop, rentang digit, pencocokan simbol, dan gambar jam. Tugas ini belum tervalidasi sebagai satu baterai klinis.
          Bukan instrumen Mini-Cog, MMSE, atau MoCA dan bukan alat diagnosis gangguan kognitif.
        </p>

        <div className="space-y-2 rounded-xl border border-sky-200/70 bg-slate-50/70 p-3.5">
          <p className="text-xs font-bold text-navy-800">
            Konteks Demografi Opsional (untuk interpretasi dokter)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {(['18-29', '30-44', '45-59', '60+'] as const).map((age) => (
              <button
                key={age}
                type="button"
                onClick={() => setAgeBracket(age)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                  ageBracket === age
                    ? 'border-sky-600 bg-sky-600 text-white'
                    : 'border-slate-200 bg-white text-navy-800'
                }`}
              >
                Usia {age}
              </button>
            ))}
            {(
              [
                ['dasar', 'Dasar'],
                ['menengah', 'Menengah'],
                ['tinggi', 'Tinggi'],
              ] as const
            ).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => setEducationLevel(id)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                  educationLevel === id
                    ? 'border-navy-800 bg-navy-800 text-white'
                    : 'border-slate-200 bg-white text-navy-800'
                }`}
              >
                Pend. {lbl}
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center gap-2.5 pt-1 text-sm text-navy-800">
          <input
            type="checkbox"
            checked={ageConfirmed}
            onChange={(e) => setAgeConfirmed(e.target.checked)}
            className="rounded border-slate-300"
          />
          <span>Saya berusia ≥18 tahun dan memahami ini bukan alat diagnosis</span>
        </label>
      </FrostedGlassCard>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['reaction', 'PVT Reaksi'],
            ['recall', 'Memori 5 Kata'],
            ['trail', 'TMT-A (15)'],
            ['tmt_b', 'TMT-B (16)'],
            ['stroop', 'Stroop (24)'],
            ['digit_span', 'Digit Span'],
            ['sdmt', 'SDMT (90s)'],
            ['clock_drawing', 'Gambar Jam'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              stopAllTasks();
              setSelectedTask(id);
              setResultView(null);
            }}
            className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
              selectedTask === id
                ? 'border-navy-800 bg-navy-800 text-white'
                : 'border-sky-200 bg-white text-navy-800 hover:bg-sky-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {selectedTask === 'reaction' ? (
        <FrostedGlassCard padding="p-6" className="space-y-4">
          <h2 className="text-base font-bold text-navy-800">
            Psychomotor Vigilance Task (PVT · 10 Trial)
          </h2>
          <p className="text-xs text-text-muted">
            Klik area target segera saat berubah HIJAU. Diawali 2 latihan, lalu 10 percobaan dengan jeda acak 1,5–4,5 dtk.
          </p>
          {!pvtActive ? (
            <button
              type="button"
              disabled={!ageConfirmed}
              onClick={() => startPvt(true)}
              className="rounded-xl bg-sky-600 px-5 py-3 text-sm font-bold text-white hover:bg-sky-700 disabled:opacity-50"
            >
              Mulai Tugas Reaksi
            </button>
          ) : (
            <div className="space-y-3">
              {pvtPractice ? (
                <ScreeningPracticeBanner
                  message={`Latihan ${pvtPracticeDone + 1}/2 · Biasakan ritme sebelum penilaian.`}
                  onSkip={() => {
                    setPvtPractice(false);
                    setPvtReady(false);
                    schedulePvt();
                  }}
                />
              ) : null}
              <button
                type="button"
                onClick={() => void tapPvt()}
                className={`flex h-40 w-full items-center justify-center rounded-2xl text-lg font-extrabold text-white transition ${
                  pvtReady ? 'bg-emerald-600' : 'bg-navy-800'
                }`}
              >
                {pvtReady
                  ? 'KLIK SEKARANG!'
                  : pvtTooEarly
                    ? 'Terlalu cepat! Tunggu warna hijau...'
                    : pvtPractice
                      ? `Latihan ${pvtPracticeDone + 1}/2 · Tunggu hijau...`
                      : `Percobaan ${pvtSamples.length + 1}/10 · Tunggu hijau...`}
              </button>
            </div>
          )}
        </FrostedGlassCard>
      ) : null}

      {selectedTask === 'recall' ? (
        <FrostedGlassCard padding="p-6" className="space-y-4">
          <h2 className="text-base font-bold text-navy-800">Tugas Memori Tertunda (5 Kata Acak)</h2>
          {recallStep === 0 ? (
            <button
              type="button"
              disabled={!ageConfirmed}
              onClick={startRecall}
              className="rounded-xl bg-sky-600 px-5 py-3 text-sm font-bold text-white disabled:opacity-50"
            >
              Mulai Tugas Ingat 5 Kata
            </button>
          ) : recallStep === 1 ? (
            <div className="space-y-3">
              <p className="text-sm text-navy-800">Hafalkan 5 kata berikut:</p>
              <div className="flex flex-wrap gap-2">
                {currentRecallSet.targets.map((w) => (
                  <span
                    key={w}
                    className="rounded-xl bg-sky-100 px-4 py-2 text-base font-extrabold text-navy-800"
                  >
                    {w}
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setRecallStep(2)}
                className="rounded-xl bg-navy-800 px-5 py-2.5 text-sm font-bold text-white"
              >
                Sudah Hafal, Lanjut Pengalih
              </button>
            </div>
          ) : recallStep === 2 ? (
            <div className="space-y-3">
              <p className="text-sm font-bold text-navy-800">
                Pengalih ({recallMathIdx + 1}/{currentRecallSet.mathDistractors.length}):{' '}
                {currentRecallSet.mathDistractors[recallMathIdx]?.prompt}
              </p>
              <div className="flex flex-wrap gap-2">
                {currentRecallSet.mathDistractors[recallMathIdx]?.choices.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => answerRecallMath(c)}
                    className="rounded-xl border border-sky-300 bg-sky-50 px-5 py-2 text-sm font-bold text-navy-800 hover:bg-sky-100"
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-navy-800">
                  Langkah A · Ingatan Bebas (opsional): ketik kata yang diingat
                </label>
                <input
                  type="text"
                  value={freeRecallInput}
                  onChange={(e) => setFreeRecallInput(e.target.value)}
                  placeholder="Contoh: meja, melati, sepeda..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-2">
                <p className="text-xs font-bold text-navy-800">
                  Langkah B · Rekognisi: pilih 5 kata yang tadi ditampilkan
                </p>
                <div className="flex flex-wrap gap-2">
                  {recognitionPool.map((w) => {
                    const sel = pickedWords.includes(w);
                    return (
                      <button
                        key={w}
                        type="button"
                        onClick={() =>
                          setPickedWords((prev) =>
                            sel ? prev.filter((x) => x !== w) : [...prev, w],
                          )
                        }
                        className={`rounded-xl border px-3.5 py-1.5 text-sm font-semibold ${
                          sel
                            ? 'border-sky-600 bg-sky-600 text-white'
                            : 'border-slate-200 bg-white text-navy-800'
                        }`}
                      >
                        {w}
                      </button>
                    );
                  })}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void finishRecall()}
                className="rounded-xl bg-navy-800 px-5 py-2.5 text-sm font-bold text-white"
              >
                Simpan Jawaban Memori
              </button>
            </div>
          )}
        </FrostedGlassCard>
      ) : null}

      {selectedTask === 'trail' || selectedTask === 'tmt_b' ? (
        <FrostedGlassCard padding="p-6" className="space-y-4">
          <h2 className="text-base font-bold text-navy-800">
            {selectedTask === 'tmt_b'
              ? 'Trail Making Part B Spasial (1–A–2–B ... 8–H)'
              : 'Trail Making Part A Spasial (1–15)'}
          </h2>
          {!(tmtActive && tmtIsPartB === (selectedTask === 'tmt_b')) ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!ageConfirmed}
                onClick={() => startTmt(selectedTask === 'tmt_b', true)}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-bold text-navy-800 disabled:opacity-50"
              >
                Latihan 4 Titik
              </button>
              <button
                type="button"
                disabled={!ageConfirmed}
                onClick={() => startTmt(selectedTask === 'tmt_b', false)}
                className="rounded-xl bg-sky-600 px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50"
              >
                {selectedTask === 'tmt_b' ? 'Mulai TMT-B (16 Titik)' : 'Mulai TMT-A (15 Titik)'}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {tmtPractice ? (
                <ScreeningPracticeBanner
                  message="Latihan 4 titik · Setelah selesai, uji spasial utama langsung dimulai."
                  onSkip={() => startTmt(selectedTask === 'tmt_b', false)}
                />
              ) : null}
              <div className="flex items-center justify-between text-xs font-bold text-navy-800">
                <span className="text-sky-700">Target berikutnya: {tmtTargetSeq[tmtNextIdx]}</span>
                <span>
                  {tmtNextIdx}/{tmtTargetSeq.length} · Salah: {tmtErrors}
                </span>
              </div>
              <div className="relative h-80 w-full overflow-hidden rounded-2xl border border-sky-200 bg-slate-50/90">
                <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                  {tmtNodes.slice(0, tmtNextIdx).map((node, i) => {
                    if (i === 0) return null;
                    const prev = tmtNodes[i - 1]!;
                    return (
                      <line
                        key={`${prev.label}-${node.label}`}
                        x1={prev.nx * 100}
                        y1={prev.ny * 100}
                        x2={node.nx * 100}
                        y2={node.ny * 100}
                        stroke="#0284c7"
                        strokeWidth={0.8}
                      />
                    );
                  })}
                </svg>
                {tmtNodes.map((node, i) => {
                  const done = i < tmtNextIdx;
                  return (
                    <button
                      key={node.label}
                      type="button"
                      onClick={() => void tapTmtNode(node.label)}
                      style={{
                        left: `${node.nx * 100}%`,
                        top: `${node.ny * 100}%`,
                        transform: 'translate(-50%, -50%)',
                      }}
                      className={`absolute flex h-10 w-10 items-center justify-center rounded-full border-2 text-xs font-extrabold shadow-xs transition ${
                        done
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-navy-800 bg-white text-navy-800 hover:bg-sky-50'
                      }`}
                    >
                      {node.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </FrostedGlassCard>
      ) : null}

      {selectedTask === 'stroop' ? (
        <FrostedGlassCard padding="p-6" className="space-y-4">
          <h2 className="text-base font-bold text-navy-800">
            Tes Stroop 24 Trial (Pilih WARNA TINTA, Bukan Teks)
          </h2>
          {!stroopActive ? (
            <button
              type="button"
              disabled={!ageConfirmed}
              onClick={() => startStroop(true)}
              className="rounded-xl bg-sky-600 px-5 py-3 text-sm font-bold text-white disabled:opacity-50"
            >
              Mulai Stroop (Latihan + 24 Trial)
            </button>
          ) : currentStroop ? (
            <div className="space-y-4 text-center">
              {stroopPractice ? (
                <ScreeningPracticeBanner
                  message={`Latihan ${stroopIdx + 1}/${stroopTrials.length} · Abaikan arti kata, pilih warna tintanya.`}
                  onSkip={() => startStroop(false)}
                />
              ) : (
                <p className="text-xs font-semibold text-text-muted">
                  Percobaan {stroopIdx + 1}/{stroopTrials.length}
                </p>
              )}
              <div className="rounded-2xl border border-sky-200 bg-white py-8">
                <span
                  className="text-4xl font-black tracking-widest"
                  style={{ color: STROOP_COLORS[currentStroop.inkIndex]?.css }}
                >
                  {currentStroop.displayWord}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {STROOP_COLORS.map((c, idx) => (
                  <button
                    key={c.label}
                    type="button"
                    onClick={() => void answerStroop(idx)}
                    className="rounded-xl border border-slate-200 bg-white py-3 text-sm font-bold text-navy-800 hover:bg-sky-50"
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </FrostedGlassCard>
      ) : null}

      {selectedTask === 'digit_span' ? (
        <FrostedGlassCard padding="p-6" className="space-y-4">
          <h2 className="text-base font-bold text-navy-800">
            Tugas Rentang Digit (Maju &amp; Mundur · 1 Angka/Detik)
          </h2>
          {!digitActive ? (
            <button
              type="button"
              disabled={!ageConfirmed}
              onClick={startDigitSpan}
              className="rounded-xl bg-sky-600 px-5 py-3 text-sm font-bold text-white disabled:opacity-50"
            >
              Mulai Digit Span
            </button>
          ) : (
            <div className="space-y-4">
              <p className="text-center text-xs font-bold text-navy-800">
                {digitView.backward ? 'FASE MUNDUR (balik urutan!)' : 'FASE MAJU (urutan sama)'} ·
                Panjang {digitView.currentLength} · Percobaan {digitView.trialAtLength + 1}/2
              </p>
              {digitShowing ? (
                <div className="flex h-28 items-center justify-center rounded-2xl bg-navy-800 text-5xl font-black text-white">
                  {digitView.currentSequence[digitRevealPos] ?? ''}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-xl border border-sky-200 bg-slate-50 py-3 text-center text-2xl font-extrabold tracking-widest text-navy-800">
                    {digitInput || '• • •'}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDigitInput((prev) => prev + d)}
                        className="rounded-xl border border-slate-200 bg-white py-2.5 text-base font-bold text-navy-800 hover:bg-sky-50"
                      >
                        {d}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setDigitInput((prev) => prev.slice(0, -1))}
                      className="rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-navy-800"
                    >
                      Hapus
                    </button>
                    <button
                      type="button"
                      onClick={() => setDigitInput((prev) => `${prev}0`)}
                      className="rounded-xl border border-slate-200 bg-white py-2.5 text-base font-bold text-navy-800 hover:bg-sky-50"
                    >
                      0
                    </button>
                    <button
                      type="button"
                      disabled={!digitInput}
                      onClick={() => void submitDigitSpan()}
                      className="rounded-xl bg-navy-800 py-2.5 text-xs font-bold text-white disabled:opacity-40"
                    >
                      Kirim
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </FrostedGlassCard>
      ) : null}

      {selectedTask === 'sdmt' ? (
        <FrostedGlassCard padding="p-6" className="space-y-4">
          <h2 className="text-base font-bold text-navy-800">
            Symbol-Digit Modalities Test (9 Simbol · 90 Detik)
          </h2>
          <div className="grid grid-cols-9 gap-1.5">
            {SDMT_SYMBOLS_9.map((sym, i) => (
              <div
                key={sym}
                className="flex flex-col items-center rounded-lg border border-sky-200 bg-slate-50 py-1.5"
              >
                <span className="text-base">{sym}</span>
                <span className="text-xs font-extrabold text-navy-800">{i + 1}</span>
              </div>
            ))}
          </div>
          {!sdmtActive ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!ageConfirmed}
                onClick={() => startSdmt(true)}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-bold text-navy-800 disabled:opacity-50"
              >
                Latihan (6 Item)
              </button>
              <button
                type="button"
                disabled={!ageConfirmed}
                onClick={() => startSdmt(false)}
                className="rounded-xl bg-sky-600 px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50"
              >
                Mulai SDMT (90s)
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {sdmtPractice ? (
                <ScreeningPracticeBanner
                  message={`Latihan ${sdmtPracticeDone + 1}/6 · Timer 90 detik dimulai setelah latihan.`}
                  onSkip={() => startSdmt(false)}
                />
              ) : (
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-rose-600">Sisa: {sdmtRemaining} dtk</span>
                  <span className="text-navy-800">
                    Benar: {sdmtCorrect}/{sdmtAttempts}
                  </span>
                </div>
              )}
              <div className="rounded-2xl border-2 border-sky-200 bg-white py-5 text-center text-5xl text-navy-800">
                {SDMT_SYMBOLS_9[sdmtCurrentIdx]}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => answerSdmt(n)}
                    className="rounded-xl border border-sky-200 bg-sky-50 py-2.5 text-base font-bold text-navy-800 hover:bg-sky-100"
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          )}
        </FrostedGlassCard>
      ) : null}

      {selectedTask === 'clock_drawing' ? (
        <FrostedGlassCard padding="p-6" className="space-y-4">
          <h2 className="text-base font-bold text-navy-800">
            Menggambar Jam Digital (Pukul 11:10)
          </h2>
          <p className="text-xs text-text-muted">
            Gambar lingkaran jam, angka 1–12, dan dua jarum menunjuk pukul 11:10. Sistem menganalisis
            kinematika goresan dan rubrik Shulman 5-poin.
          </p>
          <div className="flex justify-center">
            <canvas
              ref={clockCanvasRef}
              width={270}
              height={270}
              onPointerDown={handleClockPointerDown}
              onPointerMove={handleClockPointerMove}
              onPointerUp={handleClockPointerUp}
              onPointerLeave={handleClockPointerUp}
              onPointerCancel={handleClockPointerUp}
              className="touch-none rounded-2xl border-2 border-sky-200 bg-white shadow-xs"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={clockStrokeCount === 0}
              onClick={() => {
                clockStrokesRef.current.pop();
                setClockStrokeCount(clockStrokesRef.current.length);
                redrawClockCanvas();
              }}
              className="flex-1 rounded-xl border border-slate-300 py-2 text-xs font-semibold text-navy-800 disabled:opacity-40"
            >
              Undo Goresan
            </button>
            <button
              type="button"
              disabled={clockStrokeCount === 0}
              onClick={() => {
                clockStrokesRef.current = [];
                setClockStrokeCount(0);
                setClockRubric([]);
                redrawClockCanvas();
              }}
              className="flex-1 rounded-xl border border-slate-300 py-2 text-xs font-semibold text-navy-800 disabled:opacity-40"
            >
              Bersihkan
            </button>
          </div>
          <div className="space-y-1.5 border-t border-slate-200 pt-3">
            <p className="text-xs font-bold text-navy-800">
              Verifikasi Mandiri Rubrik Shulman (5 Kriteria):
            </p>
            {CLOCK_RUBRIC_CRITERIA.map((crit, idx) => (
              <label key={crit} className="flex items-center gap-2 text-xs text-navy-800">
                <input
                  type="checkbox"
                  checked={clockRubric.includes(idx)}
                  onChange={(e) =>
                    setClockRubric((prev) =>
                      e.target.checked ? [...prev, idx] : prev.filter((x) => x !== idx),
                    )
                  }
                  className="rounded border-slate-300"
                />
                <span>{crit}</span>
              </label>
            ))}
          </div>
          <button
            type="button"
            disabled={!ageConfirmed || clockStrokeCount === 0}
            onClick={() => void saveClockDrawing()}
            className="w-full rounded-xl bg-sky-600 py-3 text-sm font-bold text-white disabled:opacity-50"
          >
            Analisis &amp; Simpan Gambar Jam
          </button>
        </FrostedGlassCard>
      ) : null}

      {resultView ? (
        <ScreeningResultCard
          title={resultView.title}
          status={resultView.status}
          reliability={resultView.reliability}
          reliabilityNote={resultView.reliabilityNote}
          metrics={resultView.metrics}
          chart={resultView.chart}
          interpretation={resultView.interpretation}
          whenToSeeDoctor="Konsultasikan ke dokter saraf atau psikiatri bila keluhan memori, atensi, atau orientasi mulai mengganggu aktivitas harian."
          shareableSummary={resultView.shareableSummary}
          saving={saving}
          saveError={saveError}
          onRetake={resetForRetake}
          onRetrySave={() => void retrySaveLastResult()}
          chatHandoff={{
            instrumentTab: 'cognitive_screening',
            instrumentLabel: resultView.title,
            summary: resultView.shareableSummary,
            measurementId: lastSaveRef.current?.id,
          }}
        />
      ) : null}

      <FrostedGlassCard padding="p-5" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-navy-800">Riwayat Tugas Kognitif</h2>
          <button
            type="button"
            onClick={() => void loadHistory()}
            className="text-xs font-semibold text-sky-700 hover:underline"
          >
            Muat riwayat
          </button>
        </div>
        {historyError ? <p className="text-xs text-rose-600">{historyError}</p> : null}
        {history == null ? (
          <p className="text-xs text-text-muted">
            Memuat riwayat tugas kognitif tersimpan secara otomatis...
          </p>
        ) : history.length === 0 ? (
          <p className="text-xs text-text-muted">Belum ada riwayat tugas kognitif.</p>
        ) : (
          <ul className="divide-y divide-slate-200/70">
            {history.slice(0, 5).map((item) => {
              const r = item.result;
              const task = String(r.task ?? 'kognitif');
              let label = `Tugas: ${task}`;
              if (task === 'reaction') {
                label = `Reaksi · Median ${String(r.median_ms ?? '-')} ms`;
              } else if (task === 'trail' || task === 'tmt_a') {
                label = `TMT-A · ${(Number(r.completion_ms ?? 0) / 1000).toFixed(1)} dtk (${String(r.errors ?? 0)} salah)`;
              } else if (task === 'tmt_b') {
                label = `TMT-B · ${(Number(r.completion_ms ?? 0) / 1000).toFixed(1)} dtk (${String(r.errors ?? 0)} salah)`;
              } else if (task === 'recall') {
                label = `Memori 5 Kata · ${String(r.words_recalled ?? '-')}/${String(r.words_total ?? 5)}`;
              } else if (task === 'stroop') {
                label = `Stroop · Interferensi ${String(r.interference_ms ?? '-')} ms (${String(r.accuracy_pct ?? '-')}%)`;
              } else if (task === 'digit_span') {
                label = `Digit Span · Maju ${String(r.max_forward ?? '-')}, Mundur ${String(r.max_backward ?? '-')}`;
              } else if (task === 'sdmt') {
                label = `SDMT · ${String(r.correct_count ?? '-')} benar (${String(r.accuracy_pct ?? '-')}%)`;
              } else if (task === 'clock_drawing') {
                label = `Gambar Jam · Skor rubrik ${String(r.rubric_score ?? '-')}/5`;
              }
              return (
              <li key={item.id} className="flex items-center justify-between gap-3 py-2">
                <div>
                  <p className="text-sm font-medium text-navy-800">
                    {label}
                  </p>
                  <p className="text-xs text-text-muted">
                    {item.measured_at.slice(0, 16).replace('T', ' ')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteHistory(item.id)}
                  className="text-xs text-rose-600 hover:underline"
                >
                  Hapus
                </button>
              </li>
              );
            })}
          </ul>
        )}
      </FrostedGlassCard>
    </div>
  );
}
