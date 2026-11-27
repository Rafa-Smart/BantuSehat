'use client';

import { useEffect, useRef, useState } from 'react';
import { CSRF_HEADER } from '@/core/security/csrf';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';

type CognitiveTaskType =
  | 'reaction'
  | 'recall'
  | 'trail'
  | 'tmt_b'
  | 'stroop'
  | 'digit_span'
  | 'sdmt'
  | 'clock_drawing';

interface CognitiveRecordItem {
  id: string;
  measured_at: string;
  result: {
    task?: string;
    median_ms?: number;
    words_recalled?: number;
    words_total?: number;
    completion_ms?: number;
  };
}

const TARGET_WORDS = ['Meja', 'Melati', 'Sepeda'] as const;
const DISTRACTOR_OPTIONS = ['Meja', 'Buku', 'Melati', 'Awan', 'Sepeda', 'Lampu'] as const;
const REACTION_TRIALS = 5;
const TRAIL_COUNT = 8;
const TMT_B_SEQ = ['1', 'A', '2', 'B', '3', 'C', '4', 'D'] as const;
const STROOP_COLORS = [
  { label: 'MERAH', css: '#dc2626' },
  { label: 'HIJAU', css: '#16a34a' },
  { label: 'BIRU', css: '#2563eb' },
  { label: 'KUNING', css: '#ca8a04' },
] as const;
const SDMT_SYMBOLS = ['▲', '●', '■', '◆', '★', '✚'] as const;

function nowMs(): number {
  return Date.now();
}

function randomInt(max: number): number {
  return Math.floor(Math.random() * max);
}

function shuffleStrings(items: readonly string[]): string[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    const swap = arr[j];
    if (tmp !== undefined && swap !== undefined) {
      arr[i] = swap;
      arr[j] = tmp;
    }
  }
  return arr;
}

function randomDigits(len: number): string {
  let out = '';
  for (let i = 0; i < len; i++) {
    out += String(Math.floor(Math.random() * 10));
  }
  return out;
}

export function computeMedianMs(samples: number[]): number {
  if (samples.length === 0) return 0;
  const sorted = [...samples].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid] ?? 0;
  return Math.round(((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2);
}

function computeElapsedMs(startMs: number, maxMs: number): number {
  return Math.min(maxMs, Math.max(1000, Date.now() - startMs));
}

export function CognitiveScreeningScreen() {
  const [selectedTask, setSelectedTask] = useState<CognitiveTaskType>('reaction');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [summaryText, setSummaryText] = useState<string | null>(null);
  const [history, setHistory] = useState<CognitiveRecordItem[] | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);

  // Reaction state
  const [reactionActive, setReactionActive] = useState(false);
  const [reactionReady, setReactionReady] = useState(false);
  const [reactionTooEarly, setReactionTooEarly] = useState(false);
  const [reactionSamples, setReactionSamples] = useState<number[]>([]);
  const stimulusAtRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Recall state
  const [recallStep, setRecallStep] = useState<0 | 1 | 2 | 3>(0);
  const [pickedWords, setPickedWords] = useState<string[]>([]);

  // Trail state
  const [trailActive, setTrailActive] = useState(false);
  const [trailOrder, setTrailOrder] = useState<number[]>([1, 2, 3, 4, 5, 6, 7, 8]);
  const [trailNext, setTrailNext] = useState(1);
  const [trailErrors, setTrailErrors] = useState(0);
  const trailStartRef = useRef<number>(0);

  const loadHistory = async () => {
    setHistoryError(null);
    try {
      const response = await fetch('/api/healty/measurements?instrument_id=cognitive_screening');
      if (!response.ok) throw new Error('Riwayat tugas kognitif belum dapat dimuat.');
      const data = await response.json();
      setHistory(Array.isArray(data.records) ? data.records : []);
    } catch (error) {
      setHistoryError(error instanceof Error ? error.message : 'Gagal memuat riwayat.');
    }
  };

  const saveCognitiveResult = async (result: Record<string, unknown>, summary: string) => {
    setSummaryText(summary);
    setSaving(true);
    setSaveError(null);
    try {
      const response = await fetch('/api/healty/measurements', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER]: '1',
        },
        body: JSON.stringify({
          id: crypto.randomUUID(),
          instrument_id: 'cognitive_screening',
          source_type: 'cognitive_task_response',
          measured_at: new Date().toISOString(),
          protocol_version: 'cognitive-non-diagnostic-0.1',
          algorithm_version: 'cognitive-screen-0.1',
          quality_status: 'indicative',
          result,
          metadata: { platform: 'web', age_band: 'adult_18_plus' },
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.detail ?? 'Gagal menyimpan hasil tugas kognitif.');
      }
      await loadHistory();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Gagal menyimpan hasil tugas.');
    } finally {
      setSaving(false);
    }
  };

  const scheduleNextStimulus = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setReactionReady(false);
    setReactionTooEarly(false);
    const delayMs = 1000 + Math.floor(Math.random() * 1500);
    timerRef.current = setTimeout(() => {
      stimulusAtRef.current = Date.now();
      setReactionReady(true);
    }, delayMs);
  };

  const startReaction = () => {
    setReactionActive(true);
    setReactionSamples([]);
    setSummaryText(null);
    setSaveError(null);
    scheduleNextStimulus();
  };

  const tapReactionPad = async () => {
    if (!reactionActive) return;
    if (!reactionReady) {
      setReactionTooEarly(true);
      scheduleNextStimulus();
      return;
    }
    const elapsed = Math.min(3000, Math.max(100, Date.now() - stimulusAtRef.current));
    const nextSamples = [...reactionSamples, elapsed];
    setReactionSamples(nextSamples);
    if (nextSamples.length < REACTION_TRIALS) {
      scheduleNextStimulus();
      return;
    }
    if (timerRef.current) clearTimeout(timerRef.current);
    setReactionActive(false);
    setReactionReady(false);
    const median = computeMedianMs(nextSamples);
    const lapses = nextSamples.filter((ms) => ms >= 500).length;
    await saveCognitiveResult(
      { task: 'reaction', median_ms: median, lapses, trials: nextSamples.length },
      `Median waktu reaksi ${median} ms dari ${nextSamples.length} percobaan (${lapses} respons ≥500 ms). Data ini untuk pemantauan pribadi, bukan diagnosis.`,
    );
  };

  const startRecall = () => {
    setRecallStep(1);
    setPickedWords([]);
    setSummaryText(null);
    setSaveError(null);
  };

  const toggleWord = (word: string) => {
    setPickedWords((prev) => {
      if (prev.includes(word)) return prev.filter((w) => w !== word);
      if (prev.length >= 3) return prev;
      return [...prev, word];
    });
  };

  const submitRecall = async () => {
    const recalled = pickedWords.filter((w) => (TARGET_WORDS as readonly string[]).includes(w)).length;
    setRecallStep(0);
    await saveCognitiveResult(
      { task: 'recall', words_total: TARGET_WORDS.length, words_recalled: recalled },
      `Mengingat ${recalled} dari ${TARGET_WORDS.length} kata setelah pengalih perhatian singkat. Bukan instrumen Mini-Cog dan bukan diagnosis gangguan memori.`,
    );
  };

  const startTrail = () => {
    const items = Array.from({ length: TRAIL_COUNT }, (_, idx) => idx + 1);
    for (let i = items.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = items[i]!;
      items[i] = items[j]!;
      items[j] = tmp;
    }
    setTrailOrder(items);
    setTrailActive(true);
    setTrailNext(1);
    setTrailErrors(0);
    trailStartRef.current = Date.now();
    setSummaryText(null);
    setSaveError(null);
  };

  const tapTrailNumber = async (n: number) => {
    if (!trailActive) return;
    if (n !== trailNext) {
      setTrailErrors((e) => e + 1);
      return;
    }
    if (trailNext < TRAIL_COUNT) {
      setTrailNext(trailNext + 1);
      return;
    }
    const elapsed = computeElapsedMs(trailStartRef.current, 600000);
    setTrailActive(false);
    await saveCognitiveResult(
      { task: 'trail', completion_ms: elapsed, errors: trailErrors },
      `Menyelesaikan urutan 1–8 dalam ${(elapsed / 1000).toFixed(1)} detik dengan ${trailErrors} salah ketuk. Latihan & pemantauan pribadi, bukan diagnosis.`,
    );
  };

  // TMT-B state
  const [tmtBActive, setTmtBActive] = useState(false);
  const [tmtBIdx, setTmtBIdx] = useState(0);
  const [tmtBErrors, setTmtBErrors] = useState(0);
  const [tmtBOrder, setTmtBOrder] = useState<string[]>([...TMT_B_SEQ]);
  const tmtBStartRef = useRef<number>(0);

  const startTmtB = () => {
    setTmtBOrder(shuffleStrings(TMT_B_SEQ));
    setTmtBActive(true);
    setTmtBIdx(0);
    setTmtBErrors(0);
    tmtBStartRef.current = nowMs();
    setSummaryText(null);
    setSaveError(null);
  };

  const tapTmtBItem = async (item: string) => {
    if (!tmtBActive) return;
    if (item !== TMT_B_SEQ[tmtBIdx]) {
      setTmtBErrors((e) => e + 1);
      return;
    }
    if (tmtBIdx + 1 < TMT_B_SEQ.length) {
      setTmtBIdx(tmtBIdx + 1);
      return;
    }
    const elapsed = computeElapsedMs(tmtBStartRef.current, 600000);
    setTmtBActive(false);
    await saveCognitiveResult(
      { task: 'tmt_b', completion_ms: elapsed, errors: tmtBErrors },
      `TMT-B (1-A-2-B-3-C-4-D) selesai dalam ${(elapsed / 1000).toFixed(1)} detik dengan ${tmtBErrors} salah ketuk.`,
    );
  };

  // Stroop state
  const [stroopActive, setStroopActive] = useState(false);
  const [stroopTrialIdx, setStroopTrialIdx] = useState(0);
  const [stroopWordIdx, setStroopWordIdx] = useState(0);
  const [stroopInkIdx, setStroopInkIdx] = useState(0);
  const stroopShownRef = useRef<number>(0);
  const stroopCongRef = useRef<number[]>([]);
  const stroopIncongRef = useRef<number[]>([]);
  const stroopCorrectRef = useRef<number>(0);

  const nextStroopTrial = (idx: number) => {
    const w = randomInt(STROOP_COLORS.length);
    const isIncong = idx % 2 === 1;
    const ink = isIncong
      ? (w + 1 + randomInt(STROOP_COLORS.length - 1)) % STROOP_COLORS.length
      : w;
    setStroopWordIdx(w);
    setStroopInkIdx(ink);
    stroopShownRef.current = nowMs();
  };

  const startStroop = () => {
    stroopCongRef.current = [];
    stroopIncongRef.current = [];
    stroopCorrectRef.current = 0;
    setStroopActive(true);
    setStroopTrialIdx(0);
    setSummaryText(null);
    setSaveError(null);
    nextStroopTrial(0);
  };

  const answerStroop = async (chosenIdx: number) => {
    if (!stroopActive) return;
    const rt = Math.min(5000, Math.max(100, nowMs() - stroopShownRef.current));
    if (chosenIdx === stroopInkIdx) {
      stroopCorrectRef.current += 1;
      if (stroopWordIdx === stroopInkIdx) stroopCongRef.current.push(rt);
      else stroopIncongRef.current.push(rt);
    }
    if (stroopTrialIdx + 1 < 8) {
      const nextIdx = stroopTrialIdx + 1;
      setStroopTrialIdx(nextIdx);
      nextStroopTrial(nextIdx);
      return;
    }
    setStroopActive(false);
    const cong = computeMedianMs(stroopCongRef.current.length ? stroopCongRef.current : [450]);
    const incong = computeMedianMs(stroopIncongRef.current.length ? stroopIncongRef.current : [600]);
    const acc = Math.round((stroopCorrectRef.current / 8) * 100);
    await saveCognitiveResult(
      {
        task: 'stroop',
        congruent_median_ms: cong,
        incongruent_median_ms: incong,
        accuracy_pct: acc,
      },
      `Stroop: kongruen ${cong} ms, inkongruen ${incong} ms, akurasi ${acc}%.`,
    );
  };

  // Digit Span state
  const [digitActive, setDigitActive] = useState(false);
  const [digitBackward, setDigitBackward] = useState(false);
  const [digitShowing, setDigitShowing] = useState(false);
  const [digitLen, setDigitLen] = useState(3);
  const [digitSeq, setDigitSeq] = useState('');
  const [digitInput, setDigitInput] = useState('');
  const digitMaxFwdRef = useRef(0);
  const digitMaxBwdRef = useRef(0);

  const showDigitTrial = (len: number) => {
    setDigitSeq(randomDigits(len));
    setDigitInput('');
    setDigitShowing(true);
    setTimeout(() => setDigitShowing(false), 1800);
  };

  const startDigitSpan = () => {
    digitMaxFwdRef.current = 0;
    digitMaxBwdRef.current = 0;
    setDigitActive(true);
    setDigitBackward(false);
    setDigitLen(3);
    setSummaryText(null);
    setSaveError(null);
    showDigitTrial(3);
  };

  const submitDigitSpan = async () => {
    if (!digitActive) return;
    const expected = digitBackward ? digitSeq.split('').reverse().join('') : digitSeq;
    const ok = digitInput.trim() === expected;
    if (!digitBackward) {
      if (ok) {
        digitMaxFwdRef.current = digitLen;
        if (digitLen < 6) {
          const next = digitLen + 1;
          setDigitLen(next);
          showDigitTrial(next);
          return;
        }
      }
      setDigitBackward(true);
      setDigitLen(2);
      showDigitTrial(2);
      return;
    }
    if (ok) {
      digitMaxBwdRef.current = digitLen;
      if (digitLen < 5) {
        const next = digitLen + 1;
        setDigitLen(next);
        showDigitTrial(next);
        return;
      }
    }
    setDigitActive(false);
    await saveCognitiveResult(
      {
        task: 'digit_span',
        max_forward: digitMaxFwdRef.current,
        max_backward: digitMaxBwdRef.current,
      },
      `Digit Span: maju ${digitMaxFwdRef.current} digit, mundur ${digitMaxBwdRef.current} digit.`,
    );
  };

  // SDMT state
  const [sdmtActive, setSdmtActive] = useState(false);
  const [sdmtSecLeft, setSdmtSecLeft] = useState(60);
  const [sdmtSymIdx, setSdmtSymIdx] = useState(0);
  const [sdmtCorrect, setSdmtCorrect] = useState(0);
  const [sdmtAttempts, setSdmtAttempts] = useState(0);
  const sdmtCorrectRef = useRef(0);
  const sdmtAttemptsRef = useRef(0);
  const sdmtTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (sdmtTimerRef.current) clearInterval(sdmtTimerRef.current);
    };
  }, []);

  const startSdmt = () => {
    if (sdmtTimerRef.current) clearInterval(sdmtTimerRef.current);
    sdmtCorrectRef.current = 0;
    sdmtAttemptsRef.current = 0;
    setSdmtActive(true);
    setSdmtSecLeft(60);
    setSdmtCorrect(0);
    setSdmtAttempts(0);
    setSdmtSymIdx(randomInt(SDMT_SYMBOLS.length));
    setSummaryText(null);
    setSaveError(null);
    sdmtTimerRef.current = setInterval(() => {
      setSdmtSecLeft((prev) => {
        if (prev <= 1) {
          if (sdmtTimerRef.current) clearInterval(sdmtTimerRef.current);
          setSdmtActive(false);
          void saveCognitiveResult(
            {
              task: 'sdmt',
              correct_count: sdmtCorrectRef.current,
              attempts: sdmtAttemptsRef.current,
            },
            `SDMT (60s): ${sdmtCorrectRef.current} benar dari ${sdmtAttemptsRef.current} percobaan.`,
          );
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const tapSdmtDigit = (digit: number) => {
    if (!sdmtActive) return;
    sdmtAttemptsRef.current += 1;
    if (digit === sdmtSymIdx + 1) sdmtCorrectRef.current += 1;
    setSdmtAttempts(sdmtAttemptsRef.current);
    setSdmtCorrect(sdmtCorrectRef.current);
    setSdmtSymIdx(randomInt(SDMT_SYMBOLS.length));
  };

  // Clock Drawing state
  const clockCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const clockDrawingRef = useRef(false);
  const clockStartRef = useRef<number>(0);
  const [clockStrokes, setClockStrokes] = useState(0);

  const handleClockDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = clockCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    clockDrawingRef.current = true;
    if (clockStartRef.current === 0) clockStartRef.current = nowMs();
    setClockStrokes((s) => s + 1);
    ctx.beginPath();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
  };

  const handleClockMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!clockDrawingRef.current) return;
    const canvas = clockCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const handleClockUp = () => {
    clockDrawingRef.current = false;
  };

  const clearClock = () => {
    const canvas = clockCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    clockStartRef.current = 0;
    setClockStrokes(0);
  };

  const saveClock = async () => {
    if (clockStrokes < 1) return;
    const elapsed = clockStartRef.current > 0 ? computeElapsedMs(clockStartRef.current, 600000) : 5000;
    await saveCognitiveResult(
      { task: 'clock_drawing', stroke_count: clockStrokes, completion_ms: elapsed },
      `Menggambar jam (${clockStrokes} goresan dalam ${(elapsed / 1000).toFixed(1)}s).`,
    );
  };

  const deleteHistoryItem = async (recordId: string) => {
    try {
      const response = await fetch(`/api/healty/measurements/${recordId}`, {
        method: 'DELETE',
        headers: { [CSRF_HEADER]: '1' },
      });
      if (response.ok) {
        setHistory((prev) => (prev ? prev.filter((item) => item.id !== recordId) : prev));
      }
    } catch {
      setHistoryError('Gagal menghapus riwayat.');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5 py-4">
      <FrostedGlassCard className="p-5 space-y-3">
        <h1 className="text-xl font-bold text-navy-800">Latihan &amp; Pemantauan Kognitif (Non-Diagnostik)</h1>
        <p className="text-sm text-text-muted leading-relaxed">
          Berisi tugas waktu reaksi, mengingat 3 kata, dan urutan angka 1–8. Bukan instrumen Mini-Cog,
          bukan alat diagnosis demensia atau gangguan kognitif, dan ditujukan untuk dewasa ≥18 tahun.
        </p>
        <label className="flex items-center gap-2.5 text-sm text-navy-800 pt-1">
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
        {[
          { id: 'reaction' as const, label: 'Waktu Reaksi' },
          { id: 'recall' as const, label: 'Ingat 3 Kata' },
          { id: 'trail' as const, label: 'Urutan 1–8' },
          { id: 'tmt_b' as const, label: 'TMT-B (1-A-2-B)' },
          { id: 'stroop' as const, label: 'Stroop' },
          { id: 'digit_span' as const, label: 'Digit Span' },
          { id: 'sdmt' as const, label: 'SDMT (60s)' },
          { id: 'clock_drawing' as const, label: 'Gambar Jam' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSelectedTask(tab.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
              selectedTask === tab.id
                ? 'bg-sky-600 text-white border-sky-600'
                : 'bg-white/80 text-navy-800 border-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {selectedTask === 'reaction' ? (
        <FrostedGlassCard className="p-5 space-y-4 text-center">
          <h2 className="text-base font-bold text-navy-800">Tugas Waktu Reaksi ({REACTION_TRIALS} percobaan)</h2>
          {!reactionActive ? (
            <button
              type="button"
              disabled={!ageConfirmed}
              onClick={startReaction}
              className="px-5 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 disabled:opacity-50"
            >
              Mulai Tugas Reaksi
            </button>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-text-muted">
                Percobaan {reactionSamples.length + 1}/{REACTION_TRIALS}
              </p>
              {reactionTooEarly ? (
                <p className="text-xs text-rose-600">Terlalu cepat! Tunggu kotak berubah hijau.</p>
              ) : null}
              <button
                type="button"
                onClick={tapReactionPad}
                className={`w-full h-28 rounded-2xl text-white font-bold text-sm transition ${
                  reactionReady ? 'bg-emerald-600' : 'bg-navy-800'
                }`}
              >
                {reactionReady ? 'KETUK SEKARANG!' : 'Tunggu warna hijau...'}
              </button>
            </div>
          )}
        </FrostedGlassCard>
      ) : selectedTask === 'recall' ? (
        <FrostedGlassCard className="p-5 space-y-4">
          <h2 className="text-base font-bold text-navy-800">Tugas Mengingat 3 Kata</h2>
          {recallStep === 0 ? (
            <button
              type="button"
              disabled={!ageConfirmed}
              onClick={startRecall}
              className="px-5 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 disabled:opacity-50"
            >
              Mulai Tugas Ingat Kata
            </button>
          ) : recallStep === 1 ? (
            <div className="space-y-3">
              <p className="text-sm text-text-muted">Hafalkan 3 kata berikut:</p>
              <p className="text-lg font-bold text-navy-800">{TARGET_WORDS.join('  ·  ')}</p>
              <button
                type="button"
                onClick={() => setRecallStep(2)}
                className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold"
              >
                Sudah Hafal, Lanjut
              </button>
            </div>
          ) : recallStep === 2 ? (
            <div className="space-y-3">
              <p className="text-sm text-navy-800">Pengalih perhatian singkat: hitung 20 − 7 = ?</p>
              <div className="flex gap-2">
                {[11, 13, 15].map((ans) => (
                  <button
                    key={ans}
                    type="button"
                    onClick={() => setRecallStep(3)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-navy-800"
                  >
                    {ans}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-navy-800">Pilih 3 kata yang tadi Anda hafalkan:</p>
              <div className="flex flex-wrap gap-2">
                {DISTRACTOR_OPTIONS.map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => toggleWord(w)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                      pickedWords.includes(w)
                        ? 'bg-sky-600 text-white border-sky-600'
                        : 'bg-white text-navy-800 border-slate-200'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={pickedWords.length !== 3}
                onClick={submitRecall}
                className="px-4 py-2 rounded-xl bg-navy-800 text-white text-xs font-semibold disabled:opacity-50"
              >
                Simpan Jawaban Kata
              </button>
            </div>
          )}
        </FrostedGlassCard>
      ) : selectedTask === 'trail' ? (
        <FrostedGlassCard className="p-5 space-y-4">
          <h2 className="text-base font-bold text-navy-800">Tugas Urutan Angka 1–8</h2>
          {!trailActive ? (
            <button
              type="button"
              disabled={!ageConfirmed}
              onClick={startTrail}
              className="px-5 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 disabled:opacity-50"
            >
              Mulai Urutan 1–8
            </button>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-text-muted">
                Ketuk berurutan mulai dari {trailNext} (salah: {trailErrors})
              </p>
              <div className="flex flex-wrap gap-2">
                {trailOrder.map((n) => (
                  <button
                    key={n}
                    type="button"
                    disabled={n < trailNext}
                    onClick={() => tapTrailNumber(n)}
                    className="w-11 h-11 rounded-xl border border-slate-200 bg-white text-sm font-bold text-navy-800 disabled:opacity-35"
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          )}
        </FrostedGlassCard>
      ) : selectedTask === 'tmt_b' ? (
        <FrostedGlassCard className="p-5 space-y-4">
          <h2 className="text-base font-bold text-navy-800">Trail Making Part B (1-A-2-B-3-C-4-D)</h2>
          {!tmtBActive ? (
            <button
              type="button"
              disabled={!ageConfirmed}
              onClick={startTmtB}
              className="px-5 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 disabled:opacity-50"
            >
              Mulai TMT-B
            </button>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-text-muted">
                Target berikutnya: {TMT_B_SEQ[tmtBIdx] ?? '-'} (salah: {tmtBErrors})
              </p>
              <div className="flex flex-wrap gap-2">
                {tmtBOrder.map((item) => (
                  <button
                    key={item}
                    type="button"
                    disabled={TMT_B_SEQ.indexOf(item as (typeof TMT_B_SEQ)[number]) < tmtBIdx}
                    onClick={() => tapTmtBItem(item)}
                    className="w-11 h-11 rounded-xl border border-slate-200 bg-white text-sm font-bold text-navy-800 disabled:opacity-35"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          )}
        </FrostedGlassCard>
      ) : selectedTask === 'stroop' ? (
        <FrostedGlassCard className="p-5 space-y-4">
          <h2 className="text-base font-bold text-navy-800">Tes Stroop (Warna Tinta, Bukan Teks)</h2>
          {!stroopActive ? (
            <button
              type="button"
              disabled={!ageConfirmed}
              onClick={startStroop}
              className="px-5 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 disabled:opacity-50"
            >
              Mulai Tes Stroop
            </button>
          ) : (
            <div className="space-y-4 text-center">
              <p className="text-xs text-text-muted">Percobaan {stroopTrialIdx + 1}/8 · Pilih WARNA TINTA:</p>
              <p
                className="text-3xl font-extrabold"
                style={{ color: STROOP_COLORS[stroopInkIdx]?.css ?? '#000' }}
              >
                {STROOP_COLORS[stroopWordIdx]?.label ?? 'MERAH'}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {STROOP_COLORS.map((c, idx) => (
                  <button
                    key={c.label}
                    type="button"
                    onClick={() => answerStroop(idx)}
                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-navy-800"
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </FrostedGlassCard>
      ) : selectedTask === 'digit_span' ? (
        <FrostedGlassCard className="p-5 space-y-4">
          <h2 className="text-base font-bold text-navy-800">Digit Span (Maju &amp; Mundur)</h2>
          {!digitActive ? (
            <button
              type="button"
              disabled={!ageConfirmed}
              onClick={startDigitSpan}
              className="px-5 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 disabled:opacity-50"
            >
              Mulai Digit Span
            </button>
          ) : digitShowing ? (
            <div className="space-y-2 text-center">
              <p className="text-xs text-text-muted">
                {digitBackward ? 'Hafalkan & balik urutannya:' : 'Hafalkan urutan angka:'}
              </p>
              <p className="text-3xl font-bold tracking-[0.4em] text-navy-800">{digitSeq}</p>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-text-muted">
                {digitBackward ? 'Ketik angka secara TERBALIK:' : 'Ketik angka sesuai urutan:'}
              </p>
              <input
                type="text"
                inputMode="numeric"
                value={digitInput}
                onChange={(e) => setDigitInput(e.target.value)}
                placeholder="Masukkan angka..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={submitDigitSpan}
                className="px-5 py-2 rounded-xl bg-sky-600 text-white text-sm font-semibold"
              >
                Kirim Jawaban
              </button>
            </div>
          )}
        </FrostedGlassCard>
      ) : selectedTask === 'sdmt' ? (
        <FrostedGlassCard className="p-5 space-y-4">
          <h2 className="text-base font-bold text-navy-800">Symbol-Digit Modalities Test (60s)</h2>
          <div className="flex flex-wrap gap-2">
            {SDMT_SYMBOLS.map((sym, idx) => (
              <span key={sym} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold">
                {sym} = {idx + 1}
              </span>
            ))}
          </div>
          {!sdmtActive ? (
            <button
              type="button"
              disabled={!ageConfirmed}
              onClick={startSdmt}
              className="px-5 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 disabled:opacity-50"
            >
              Mulai SDMT (60 Detik)
            </button>
          ) : (
            <div className="space-y-3 text-center">
              <p className="text-xs text-text-muted">
                Sisa waktu: {sdmtSecLeft}s · Benar: {sdmtCorrect}/{sdmtAttempts}
              </p>
              <p className="text-4xl">{SDMT_SYMBOLS[sdmtSymIdx] ?? '▲'}</p>
              <div className="flex flex-wrap justify-center gap-2">
                {SDMT_SYMBOLS.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => tapSdmtDigit(idx + 1)}
                    className="w-11 h-11 rounded-xl border border-slate-200 bg-white text-sm font-bold text-navy-800"
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>
            </div>
          )}
        </FrostedGlassCard>
      ) : (
        <FrostedGlassCard className="p-5 space-y-4">
          <h2 className="text-base font-bold text-navy-800">Menggambar Jam (Pukul 11:10)</h2>
          <p className="text-xs text-text-muted">
            Gambar lingkaran jam, angka, dan jarum menunjukkan pukul 11:10.
          </p>
          <div className="flex justify-center">
            <canvas
              ref={clockCanvasRef}
              width={240}
              height={240}
              onPointerDown={handleClockDown}
              onPointerMove={handleClockMove}
              onPointerUp={handleClockUp}
              className="touch-none rounded-xl border border-slate-300 bg-white"
            />
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={clearClock}
              className="flex-1 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-navy-800"
            >
              Hapus
            </button>
            <button
              type="button"
              disabled={!ageConfirmed || clockStrokes < 1}
              onClick={saveClock}
              className="flex-1 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              Simpan Gambar Jam
            </button>
          </div>
        </FrostedGlassCard>
      )}

      {summaryText ? (
        <FrostedGlassCard className="p-5 space-y-2">
          <h2 className="text-base font-bold text-navy-800">Ringkasan Tugas Kognitif</h2>
          <p className="text-sm text-navy-800">{summaryText}</p>
          <p className="text-xs text-text-muted">
            {saving ? 'Menyimpan hasil...' : saveError ?? 'Tersimpan ke riwayat pengukuran akun.'}
          </p>
        </FrostedGlassCard>
      ) : null}

      <FrostedGlassCard className="p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-navy-800">Riwayat Tugas Kognitif</h2>
          <button
            type="button"
            onClick={loadHistory}
            className="text-xs font-semibold text-sky-700 hover:underline"
          >
            Muat riwayat
          </button>
        </div>
        {historyError ? <p className="text-xs text-rose-600">{historyError}</p> : null}
        {history == null ? (
          <p className="text-xs text-text-muted">Klik &ldquo;Muat riwayat&rdquo; untuk melihat hasil tersimpan.</p>
        ) : history.length === 0 ? (
          <p className="text-xs text-text-muted">Belum ada riwayat tugas kognitif.</p>
        ) : (
          <ul className="divide-y divide-slate-200/70">
            {history.slice(0, 5).map((item) => (
              <li key={item.id} className="py-2 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-navy-800">Tugas: {item.result.task ?? '-'}</p>
                  <p className="text-xs text-text-muted">{item.measured_at.slice(0, 16).replace('T', ' ')}</p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteHistoryItem(item.id)}
                  className="text-xs text-rose-600 hover:underline"
                >
                  Hapus
                </button>
              </li>
            ))}
          </ul>
        )}
      </FrostedGlassCard>
    </div>
  );
}
