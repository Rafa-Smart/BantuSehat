'use client';

import { useRef, useState } from 'react';
import {
  createUuidV4,
  deleteMeasurementRecord,
  listMeasurementRecords,
  saveMeasurementRecord,
  type MeasurementRecordDto,
} from '@/data/measurements/measurement-client';
import {
  DigitsInNoiseSession,
  type DinSummary,
} from '@/domain/services/digits-in-noise';
import {
  HEARING_FREQUENCIES_HZ,
  HughsonWestlakeEngine,
  TINNITUS_PITCH_PRESETS_HZ,
  summarizeHearingOutcome,
  type HughsonWestlakeSummary,
} from '@/domain/services/hearing-screening';
import {
  THI_QUESTIONS_25,
  evaluateThi25,
} from '@/domain/services/thi-questionnaire';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import {
  AudiogramCurveChart,
  BarComparisonChart,
  SparklineTrendChart,
} from '@/presentation/components/screening-charts';
import {
  ScreeningResultCard,
  ScreeningStageStepper,
  type IndicativeStatus,
  type MethodologyReference,
  type ReliabilityGrade,
  type ScreeningStage,
} from '@/presentation/components/screening-flow-shell';

type HearingTab = 'pure_tone' | 'din' | 'tinnitus';
type StereoCheckState = 'unchecked' | 'right_ok' | 'reversed' | 'both_ears';

const METHODOLOGY: MethodologyReference = {
  title: 'Suite Pendengaran (Hughson-Westlake · DIN · THI-25)',
  protocolSummary:
    'Nada murni memakai algoritma Modified Hughson-Westlake (turun 2 langkah / naik 1 langkah, ' +
    '7 level relatif -36..0 dB rel, ~20% catch trial hening) dengan verifikasi stereo L/R. ' +
    'Digits-in-Noise menyajikan 12 triplet 3 angka Indonesia di atas derau latar adaptif (1-up 1-down). ' +
    'Tinnitus mencakup pitch matching logaritmik + cek oktaf dan kuesioner THI 25 butir penuh.',
  metricNotes:
    'Ambang relatif tiap frekuensi diplot pada kurva O (kanan) / X (kiri), SRT-50 dB rel untuk DIN, ' +
    'dan skor THI 0–100 (subskala Fungsional/44, Emosional/36, Katastropik/20, Derajat 1–5).',
  citations: [
    'ASHA (2005). Guidelines for Manual Pure-Tone Threshold Audiometry (Modified Hughson-Westlake).',
    'Potgieter JM, Swanepoel DW, et al. (2016). Smartphone-based Digits-in-Noise hearing test (WHO hearWHO).',
    'Newman CW, et al. (1996); Bashiruddin J, et al. (FKUI-RSCM) — Validasi THI Bahasa Indonesia.',
  ],
  limitations:
    'Seluruh pengukuran bersifat tidak terkalibrasi (calibrated: false, bukan dB HL) dan indikatif non-diagnostik. ' +
    'Karakteristik earphone/headphone serta bising lingkungan memengaruhi ambang relatif.',
};

export function HearingScreeningScreen() {
  const [activeTab, setActiveTab] = useState<HearingTab>('pure_tone');
  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeNoiseNodeRef = useRef<AudioBufferSourceNode | null>(null);

  // --- Tab 1: Pure-Tone (Modified Hughson-Westlake) ---
  const [headphoneConfirmed, setHeadphoneConfirmed] = useState(false);
  const [quietRoomConfirmed, setQuietRoomConfirmed] = useState(false);
  const [stereoCheck, setStereoCheck] = useState<StereoCheckState>('unchecked');
  const [hwStarted, setHwStarted] = useState(false);
  const hwEngineRef = useRef<HughsonWestlakeEngine>(new HughsonWestlakeEngine(HEARING_FREQUENCIES_HZ, 42));
  const [hwView, setHwView] = useState<{
    ear: 'right' | 'left';
    frequencyHz: number;
    levelIndex: number;
    relativeDb: number;
    freqIndex: number;
    progressFraction: number;
  }>({
    ear: 'right',
    frequencyHz: 250,
    levelIndex: 4,
    relativeDb: -12,
    freqIndex: 0,
    progressFraction: 0.02,
  });
  const [hwSummary, setHwSummary] = useState<HughsonWestlakeSummary | null>(null);
  const [playingTone, setPlayingTone] = useState(false);
  const [hwSaving, setHwSaving] = useState(false);
  const [hwSaveError, setHwSaveError] = useState<string | null>(null);

  // --- Tab 2: Digits-in-Noise (DIN) ---
  const [dinStarted, setDinStarted] = useState(false);
  const dinSessionRef = useRef<DigitsInNoiseSession>(new DigitsInNoiseSession(101));
  const [dinView, setDinView] = useState<{ trialIndex: number; snrDb: number }>({
    trialIndex: 0,
    snrDb: 2,
  });
  const [dinSummary, setDinSummary] = useState<DinSummary | null>(null);
  const [dinInput, setDinInput] = useState('');
  const [dinPlaying, setDinPlaying] = useState(false);
  const [dinSaving, setDinSaving] = useState(false);
  const [dinSaveError, setDinSaveError] = useState<string | null>(null);

  // --- Tab 3: Tinnitus & Full THI-25 ---
  const [hasTinnitus, setHasTinnitus] = useState(false);
  const [tinnitusPitchHz, setTinnitusPitchHz] = useState<number>(4000);
  const [tinnitusEar, setTinnitusEar] = useState<'right' | 'left' | 'both'>('both');
  const [thiPage, setThiPage] = useState(0);
  const [thiAnswers, setThiAnswers] = useState<Record<number, number>>({});
  const [tinnitusSaving, setTinnitusSaving] = useState(false);
  const [tinnitusStatus, setTinnitusStatus] = useState<string | null>(null);

  // --- History ---
  const [history, setHistory] = useState<MeasurementRecordDto[] | null>(null);
  const [dinHistory, setDinHistory] = useState<MeasurementRecordDto[]>([]);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const ensureAudioContext = (): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      void audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  };

  const stopAllAudio = () => {
    try {
      activeNoiseNodeRef.current?.stop();
      activeNoiseNodeRef.current = null;
    } catch {
      // ignore
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  };

  const playTone = (hz: number, ear: 'right' | 'left' | 'both', amplitude: number, durationSec = 0.8) => {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(hz, now);

    const gain = ctx.createGain();
    const safeAmp = Math.max(0.004, Math.min(0.36, amplitude));
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(safeAmp, now + 0.03);
    gain.gain.setValueAtTime(safeAmp, now + durationSec - 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    if (ear !== 'both' && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(ear === 'right' ? 1 : -1, now);
      osc.connect(gain);
      gain.connect(panner);
      panner.connect(ctx.destination);
    } else {
      osc.connect(gain);
      gain.connect(ctx.destination);
    }

    setPlayingTone(true);
    osc.start(now);
    osc.stop(now + durationSec);
    osc.onended = () => setPlayingTone(false);
  };

  const playSpeechShapedPinkNoise = (amplitude: number, durationSec = 3.0) => {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    stopAllAudio();
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const channel = buffer.getChannelData(0);

    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
      channel[i] = Math.max(-1, Math.min(1, pink * amplitude));
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = 1200;
    bandpass.Q.value = 0.7;

    src.connect(bandpass);
    bandpass.connect(ctx.destination);
    activeNoiseNodeRef.current = src;
    src.start();
    src.onended = () => {
      if (activeNoiseNodeRef.current === src) activeNoiseNodeRef.current = null;
    };
  };

  const loadHistory = async () => {
    setHistoryError(null);
    try {
      const [pureRows, dinRows] = await Promise.all([
        listMeasurementRecords('hearing_screening'),
        listMeasurementRecords('digits_in_noise'),
      ]);
      setHistory(pureRows);
      setDinHistory(dinRows);
    } catch (error) {
      setHistoryError(error instanceof Error ? error.message : 'Gagal memuat riwayat.');
    }
  };

  const handleDeleteHistory = async (recordId: string) => {
    try {
      await deleteMeasurementRecord(recordId);
      setHistory((prev) => (prev ? prev.filter((item) => item.id !== recordId) : prev));
      setDinHistory((prev) => prev.filter((item) => item.id !== recordId));
    } catch {
      setHistoryError('Gagal menghapus riwayat.');
    }
  };

  const syncHwView = (engine: HughsonWestlakeEngine) => {
    const p = engine.currentPrompt;
    setHwView({
      ear: p.ear,
      frequencyHz: p.frequencyHz,
      levelIndex: p.levelIndex,
      relativeDb: p.relativeDb,
      freqIndex: engine.freqIndex,
      progressFraction: engine.progressFraction,
    });
  };

  // --- Tab 1 handlers ---
  const startHwTest = () => {
    const engine = new HughsonWestlakeEngine(
      HEARING_FREQUENCIES_HZ,
      Date.now() % 10000,
    );
    hwEngineRef.current = engine;
    syncHwView(engine);
    setHwStarted(true);
    setHwSummary(null);
    setHwSaveError(null);
  };

  const playCurrentHwPrompt = () => {
    const prompt = hwEngineRef.current.currentPrompt;
    if (prompt.isCatchTrial) {
      setPlayingTone(true);
      setTimeout(() => setPlayingTone(false), 750);
      return;
    }
    playTone(prompt.frequencyHz, prompt.ear, prompt.amplitude, 0.8);
  };

  const saveHwResult = async (summary: HughsonWestlakeSummary) => {
    setHwSaving(true);
    setHwSaveError(null);
    try {
      await saveMeasurementRecord({
        id: createUuidV4(),
        instrument_id: 'hearing_screening',
        source_type: 'pure_tone_response',
        measured_at: new Date().toISOString(),
        protocol_version: 'hughson-westlake-uncalibrated-2.0',
        algorithm_version: 'hw-adaptive-2.0',
        quality_status: 'indicative',
        result: {
          right_heard_hz: summary.rightHeardHz,
          left_heard_hz: summary.leftHeardHz,
          right_threshold_rel_db: summary.rightThresholdRelDb,
          left_threshold_rel_db: summary.leftThresholdRelDb,
          catch_trials_total: summary.catchTrialsTotal,
          catch_false_positives: summary.catchFalsePositives,
          false_positive_rate: summary.falsePositiveRate,
          asymmetric_alert: summary.asymmetricAlert,
          calibrated: false,
        },
        metadata: {
          platform: 'web',
          headphone_confirmed: headphoneConfirmed,
          quiet_room_confirmed: quietRoomConfirmed,
          stereo_check: stereoCheck,
          reliability_grade: summary.reliabilityGrade,
        },
      });
      await loadHistory();
    } catch (error) {
      setHwSaveError(error instanceof Error ? error.message : 'Gagal menyimpan hasil.');
    } finally {
      setHwSaving(false);
    }
  };

  const recordHwResponse = async (heard: boolean) => {
    hwEngineRef.current.recordResponse(heard);
    if (hwEngineRef.current.isFinished) {
      const summary = hwEngineRef.current.summarize();
      setHwSummary(summary);
      await saveHwResult(summary);
    } else {
      syncHwView(hwEngineRef.current);
    }
  };

  // --- Tab 2 handlers ---
  const startDinTest = () => {
    const session = new DigitsInNoiseSession(Date.now() % 10000);
    dinSessionRef.current = session;
    setDinView({ trialIndex: session.currentTrialIndex, snrDb: session.currentSnrDb });
    setDinStarted(true);
    setDinSummary(null);
    setDinInput('');
    setDinSaveError(null);
  };

  const playDinStimulus = () => {
    const session = dinSessionRef.current;
    setDinPlaying(true);
    playSpeechShapedPinkNoise(session.currentNoiseAmplitude, 3.0);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const utter = new SpeechSynthesisUtterance(session.spokenPhraseForCurrent());
        utter.lang = 'id-ID';
        utter.rate = 0.9;
        utter.onend = () => setDinPlaying(false);
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utter);
        setTimeout(() => setDinPlaying(false), 3100);
        return;
      } catch {
        // fallback below
      }
    }
    setTimeout(() => setDinPlaying(false), 2000);
  };

  const saveDinResult = async (summary: DinSummary) => {
    setDinSaving(true);
    setDinSaveError(null);
    try {
      await saveMeasurementRecord({
        id: createUuidV4(),
        instrument_id: 'digits_in_noise',
        source_type: 'digits_in_noise_response',
        measured_at: new Date().toISOString(),
        protocol_version: 'din-id-uncalibrated-1.0',
        algorithm_version: 'din-1up1down-1.0',
        quality_status: 'indicative',
        result: {
          srt_rel_db: summary.srtRelDb,
          indicative_score_0_100: summary.indicativeScore0To100,
          trials: summary.trials,
          correct_triplets: summary.correctTriplets,
          band: summary.band,
          snr_trajectory: summary.snrTrajectory,
          calibrated: false,
        },
        metadata: {
          platform: 'web',
          headphone_confirmed: headphoneConfirmed,
          quiet_room_confirmed: quietRoomConfirmed,
          reliability_grade: summary.trials >= 12 ? 'high' : 'medium',
        },
      });
      await loadHistory();
    } catch (error) {
      setDinSaveError(error instanceof Error ? error.message : 'Gagal menyimpan hasil DIN.');
    } finally {
      setDinSaving(false);
    }
  };

  const submitDinAnswer = async () => {
    if (dinInput.length < 3) return;
    stopAllAudio();
    const session = dinSessionRef.current;
    session.submitResponse(dinInput);
    setDinInput('');
    if (session.isFinished) {
      const summary = session.summarize();
      setDinSummary(summary);
      await saveDinResult(summary);
    } else {
      setDinView({ trialIndex: session.currentTrialIndex, snrDb: session.currentSnrDb });
    }
  };

  // --- Tab 3 handlers ---
  const thiEval = evaluateThi25(thiAnswers);
  const saveTinnitus = async () => {
    setTinnitusSaving(true);
    setTinnitusStatus(null);
    try {
      await saveMeasurementRecord({
        id: createUuidV4(),
        instrument_id: 'tinnitus_screening',
        source_type: 'tinnitus_matching',
        measured_at: new Date().toISOString(),
        protocol_version: 'thi-25-id-v2.0',
        algorithm_version: 'thi-fkui-2.0',
        quality_status: 'indicative',
        result: {
          has_tinnitus: hasTinnitus,
          ...(hasTinnitus
            ? {
                matched_hz: tinnitusPitchHz,
                ear_side: tinnitusEar,
                thi_score: thiEval.totalScore,
                thi_grade: thiEval.grade,
                functional_score: thiEval.functionalScore,
                emotional_score: thiEval.emotionalScore,
                catastrophic_score: thiEval.catastrophicScore,
              }
            : {}),
          calibrated: false,
        },
        metadata: {
          platform: 'web',
          calibrated: false,
          answered_items: Object.keys(thiAnswers).length,
          reliability_grade: !hasTinnitus || Object.keys(thiAnswers).length >= 25 ? 'high' : 'medium',
        },
      });
      setTinnitusStatus('Hasil skrining tinnitus & THI-25 tersimpan.');
    } catch (err) {
      setTinnitusStatus(err instanceof Error ? err.message : 'Gagal menyimpan hasil tinnitus.');
    } finally {
      setTinnitusSaving(false);
    }
  };

  const currentStage: ScreeningStage =
    activeTab === 'pure_tone'
      ? !hwStarted
        ? 'prepare'
        : hwSummary
          ? 'result'
          : 'active'
      : activeTab === 'din'
        ? !dinStarted
          ? 'prepare'
          : dinSummary
            ? 'result'
            : 'active'
        : !hasTinnitus
          ? 'prepare'
          : Object.keys(thiAnswers).length >= 25
            ? 'result'
            : 'active';

  const logMin = Math.log2(250);
  const logMax = Math.log2(12000);
  const logVal = Math.max(logMin, Math.min(logMax, Math.log2(Math.max(250, tinnitusPitchHz))));
  const pageQuestions = THI_QUESTIONS_25.slice(thiPage * 5, thiPage * 5 + 5);

  return (
    <div className="mx-auto max-w-3xl space-y-5 py-4">
      <ScreeningStageStepper
        current={currentStage}
        methodology={METHODOLOGY}
        includePractice={false}
      />

      <div className="grid grid-cols-3 gap-2">
        {(
          [
            ['pure_tone', 'Nada Murni (HW)'],
            ['din', 'Digits-in-Noise'],
            ['tinnitus', 'Tinnitus & THI-25'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              stopAllAudio();
              setActiveTab(id);
            }}
            className={`rounded-2xl border px-3 py-2.5 text-xs font-bold transition ${
              activeTab === id
                ? 'border-navy-800 bg-navy-800 text-white shadow-xs'
                : 'border-sky-200 bg-white text-navy-800 hover:bg-sky-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'pure_tone' ? (
        !hwStarted ? (
          <div className="space-y-4">
            <FrostedGlassCard padding="p-6" className="space-y-4">
              <div>
                <h1 className="text-xl font-bold text-navy-800">
                  Skrining Pendengaran Pure-Tone (Indikatif)
                </h1>
                <p className="mt-1 text-sm leading-relaxed text-text-muted">
                  Menggunakan protokol Modified Hughson-Westlake (250–8000 Hz, 7 level relatif logaritmik,
                  catch trial hening) dengan earphone/headphone. Tidak terkalibrasi (bukan dB HL),
                  bukan audiometri klinis, dan bukan alat diagnosis.
                </p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs font-medium text-amber-900">
                Keamanan volume: atur volume perangkat sekitar 40–50% sebelum mulai. Lepas earphone bila tidak nyaman.
              </div>
              <div className="space-y-2 rounded-xl border border-sky-200/80 bg-slate-50/70 p-4">
                <p className="text-xs font-bold text-navy-800">1. Verifikasi Stereo Kiri / Kanan</p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={playingTone}
                    onClick={() => playTone(1000, 'right', 0.14, 0.7)}
                    className="rounded-xl border border-sky-600 bg-white px-3.5 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-50 disabled:opacity-60"
                  >
                    {playingTone ? 'Memutar Nada Kanan...' : 'Uji Stereo Telinga Kanan (1000 Hz)'}
                  </button>
                  {(
                    [
                      ['right_ok', 'Terdengar di Kanan'],
                      ['reversed', 'Di Kiri (Terbalik)'],
                      ['both_ears', 'Kedua Telinga (Mono)'],
                    ] as const
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setStereoCheck(val)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                        stereoCheck === val
                          ? 'border-sky-600 bg-sky-600 text-white'
                          : 'border-slate-200 bg-white text-navy-800'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                {stereoCheck === 'reversed' ? (
                  <p className="text-xs font-medium text-amber-700">
                    Posisi earphone tampak tertukar kiri/kanan. Tukar sisi sebelum melanjutkan.
                  </p>
                ) : null}
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2.5 text-sm text-navy-800">
                  <input
                    type="checkbox"
                    checked={headphoneConfirmed}
                    onChange={(e) => setHeadphoneConfirmed(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Saya memakai earphone/headphone kiri &amp; kanan dengan benar</span>
                </label>
                <label className="flex items-center gap-2.5 text-sm text-navy-800">
                  <input
                    type="checkbox"
                    checked={quietRoomConfirmed}
                    onChange={(e) => setQuietRoomConfirmed(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Saya berada di ruangan yang relatif tenang</span>
                </label>
              </div>
            </FrostedGlassCard>

            <button
              type="button"
              disabled={!headphoneConfirmed || !quietRoomConfirmed}
              onClick={startHwTest}
              className="w-full rounded-2xl bg-sky-600 px-5 py-3.5 text-sm font-bold text-white shadow-xs transition hover:bg-sky-700 disabled:opacity-50"
            >
              Mulai Skrining Telinga Kanan
            </button>
          </div>
        ) : hwSummary == null ? (
          <FrostedGlassCard padding="p-6" className="space-y-4 text-center">
            <div className="flex items-center justify-between text-xs font-bold text-navy-800">
              <span>
                {hwView.ear === 'right'
                  ? 'Langkah 1/2 · Telinga Kanan'
                  : 'Langkah 2/2 · Telinga Kiri'}
              </span>
              <span>
                Frekuensi {hwView.freqIndex + 1}/{HEARING_FREQUENCIES_HZ.length}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-sky-100">
              <div
                className="h-full rounded-full bg-sky-600 transition-all"
                style={{ width: `${Math.round(hwView.progressFraction * 100)}%` }}
              />
            </div>

            <div className="rounded-2xl border border-sky-200/80 bg-slate-50/80 py-6 px-4 space-y-3">
              <p className="text-3xl font-extrabold text-navy-800">{hwView.frequencyHz} Hz</p>
              <p className="text-xs text-text-muted">
                Level relatif adaptif: {hwView.relativeDb} dB rel (Langkah {hwView.levelIndex + 1}/7)
              </p>
              <button
                type="button"
                disabled={playingTone}
                onClick={playCurrentHwPrompt}
                className="rounded-xl bg-sky-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-sky-700 disabled:opacity-60"
              >
                {playingTone ? 'Memutar Stimulus...' : `Putar Nada ${hwView.frequencyHz} Hz`}
              </button>
            </div>

            <p className="text-xs text-text-muted">
              Jawab sesuai yang benar-benar terdengar. Sebagian percobaan sengaja hening (catch trial).
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => void recordHwResponse(false)}
                className="rounded-xl border border-slate-300 py-3 text-sm font-bold text-navy-800 hover:bg-slate-50"
              >
                Tidak Terdengar
              </button>
              <button
                type="button"
                onClick={() => void recordHwResponse(true)}
                className="rounded-xl bg-navy-800 py-3 text-sm font-bold text-white hover:bg-navy-700"
              >
                Terdengar
              </button>
            </div>
          </FrostedGlassCard>
        ) : (
          <ScreeningResultCard
            title="Hasil Indikatif Skrining Pendengaran"
            status={
              hwSummary.rightHeardHz.length + hwSummary.leftHeardHz.length === 14 &&
              !hwSummary.asymmetricAlert
                ? 'normal'
                : hwSummary.rightHeardHz.length + hwSummary.leftHeardHz.length >= 12 &&
                    !hwSummary.asymmetricAlert
                  ? 'monitor'
                  : 'consult'
            }
            reliability={hwSummary.reliabilityGrade as ReliabilityGrade}
            reliabilityNote={
              hwSummary.catchTrialsTotal > 0
                ? `Catch trial hening: ${hwSummary.catchTrialsTotal - hwSummary.catchFalsePositives}/${hwSummary.catchTrialsTotal} tepat (FP ${Math.round(hwSummary.falsePositiveRate * 100)}%)`
                : 'Skala relatif tidak terkalibrasi (bukan dB HL)'
            }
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
              `Kanan: ${hwSummary.rightHeardHz.length ? `${hwSummary.rightHeardHz.join(', ')} Hz` : 'tidak ada'} · ` +
              `Kiri: ${hwSummary.leftHeardHz.length ? `${hwSummary.leftHeardHz.join(', ')} Hz` : 'tidak ada'}.`
            }
            whenToSeeDoctor="Segera konsultasi ke dokter THT-KL bila penurunan pendengaran terjadi mendadak, asimetris antara kiri & kanan, disertai nyeri, atau keluar cairan."
            shareableSummary={`BantuSehat · Skrining Pendengaran Hughson-Westlake (Indikatif)\nKanan: ${hwSummary.rightHeardHz.length}/7 Hz | Kiri: ${hwSummary.leftHeardHz.length}/7 Hz | Reliabilitas: ${hwSummary.reliabilityGrade}`}
            saving={hwSaving}
            saveError={hwSaveError}
            onRetrySave={() => void saveHwResult(hwSummary)}
            onRetake={startHwTest}
          />
        )
      ) : null}

      {activeTab === 'din' ? (
        !dinStarted ? (
          <div className="space-y-4">
            <FrostedGlassCard padding="p-6" className="space-y-3">
              <h2 className="text-lg font-bold text-navy-800">
                Tes Digits-in-Noise (DIN) Bahasa Indonesia
              </h2>
              <p className="text-sm leading-relaxed text-text-muted">
                Terinspirasi protokol WHO hearWHO: dengarkan 12 triplet 3 angka Indonesia di atas derau latar
                berbentuk spektrum wicara (speech-shaped noise). Rasio sinyal/derau beradaptasi otomatis 1-up 1-down.
              </p>
              <p className="text-xs text-text-muted">
                Tidak terkalibrasi (calibrated: false). Lebih tahan perbedaan earphone karena berbasis rasio SNR relatif.
              </p>
            </FrostedGlassCard>
            <button
              type="button"
              onClick={startDinTest}
              className="w-full rounded-2xl bg-teal-700 px-5 py-3.5 text-sm font-bold text-white hover:bg-teal-800"
            >
              Mulai Tes Digits-in-Noise (12 Triplet)
            </button>
          </div>
        ) : dinSummary == null ? (
          <FrostedGlassCard padding="p-6" className="space-y-4">
            <div className="flex items-center justify-between text-xs font-bold text-navy-800">
              <span>
                Triplet {dinView.trialIndex + 1} / {DigitsInNoiseSession.totalTrials}
              </span>
              <span className="rounded-full bg-sky-100 px-3 py-1 text-navy-800">
                SNR {dinView.snrDb >= 0 ? '+' : ''}
                {dinView.snrDb} dB rel
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-sky-100">
              <div
                className="h-full rounded-full bg-teal-600 transition-all"
                style={{
                  width: `${Math.round((dinView.trialIndex / DigitsInNoiseSession.totalTrials) * 100)}%`,
                }}
              />
            </div>

            <button
              type="button"
              disabled={dinPlaying}
              onClick={playDinStimulus}
              className="w-full rounded-xl bg-teal-700 py-3 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {dinPlaying ? 'Memutar Derau + 3 Angka...' : 'Putar Derau + 3 Angka'}
            </button>

            <div className="flex justify-center gap-3">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="flex h-14 w-14 items-center justify-center rounded-xl border-2 border-sky-200 bg-slate-50 text-2xl font-extrabold text-navy-800"
                >
                  {dinInput[idx] ?? '•'}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button
                  key={d}
                  type="button"
                  disabled={dinInput.length >= 3}
                  onClick={() => setDinInput((prev) => (prev.length < 3 ? prev + d : prev))}
                  className="rounded-xl border border-slate-200 bg-white py-2.5 text-base font-bold text-navy-800 hover:bg-sky-50 disabled:opacity-40"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                disabled={dinInput.length === 0}
                onClick={() => setDinInput((prev) => prev.slice(0, -1))}
                className="rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-navy-800 hover:bg-slate-50 disabled:opacity-40"
              >
                Hapus
              </button>
              <button
                type="button"
                disabled={dinInput.length >= 3}
                onClick={() => setDinInput((prev) => (prev.length < 3 ? `${prev}0` : prev))}
                className="rounded-xl border border-slate-200 bg-white py-2.5 text-base font-bold text-navy-800 hover:bg-sky-50 disabled:opacity-40"
              >
                0
              </button>
              <button
                type="button"
                disabled={dinInput.length < 3}
                onClick={() => void submitDinAnswer()}
                className="rounded-xl bg-navy-800 py-2.5 text-xs font-bold text-white hover:bg-navy-700 disabled:opacity-40"
              >
                Kirim
              </button>
            </div>
          </FrostedGlassCard>
        ) : (
          <ScreeningResultCard
            title="Hasil Indikatif Digits-in-Noise (DIN)"
            status={
              (dinSummary.band === 'good'
                ? 'normal'
                : dinSummary.band === 'monitor'
                  ? 'monitor'
                  : 'consult') as IndicativeStatus
            }
            reliability="high"
            reliabilityNote={`${dinSummary.trials} triplet selesai · Skala SNR relatif non-kalibrasi`}
            metrics={[
              {
                label: 'Skor Indikatif',
                value: `${dinSummary.indicativeScore0To100}/100`,
                sublabel: 'Berbasis SRT-50',
                tone: dinSummary.band === 'good' ? 'green' : dinSummary.band === 'monitor' ? 'amber' : 'rose',
              },
              {
                label: 'SRT-50 Relatif',
                value: `${dinSummary.srtRelDb} dB`,
                sublabel: 'Makin negatif = baik',
              },
              {
                label: 'Triplet Benar',
                value: `${dinSummary.correctTriplets}/${dinSummary.trials}`,
                sublabel: '3 angka tepat',
              },
            ]}
            chart={
              <SparklineTrendChart
                title="Lintasan Adaptif SNR (12 Triplet)"
                values={dinSummary.snrTrajectory}
                unit="dB rel"
              />
            }
            interpretation={
              dinSummary.band === 'good'
                ? `Pemahaman angka di dalam derau latar tampak baik pada skala SNR relatif (${dinSummary.srtRelDb} dB rel).`
                : dinSummary.band === 'monitor'
                  ? `Terdapat sedikit kesulitan membedakan ucapan saat derau meningkat (SRT-50 ${dinSummary.srtRelDb} dB rel).`
                  : `Memerlukan rasio sinyal jauh lebih kuat daripada derau latar (SRT-50 ${dinSummary.srtRelDb} dB rel). Disarankan pemeriksaan audiologi.`
            }
            whenToSeeDoctor="Bila Anda sering kesulitan menangkap percakapan di tempat bising, jadwalkan pemeriksaan pendengaran formal ke dokter THT-KL."
            shareableSummary={`BantuSehat · Digits-in-Noise\nSkor: ${dinSummary.indicativeScore0To100}/100 | SRT-50: ${dinSummary.srtRelDb} dB rel`}
            saving={dinSaving}
            saveError={dinSaveError}
            onRetrySave={() => void saveDinResult(dinSummary)}
            onRetake={startDinTest}
          />
        )
      ) : null}

      {activeTab === 'tinnitus' ? (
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
              <div className="space-y-2">
                <p className="text-xs font-bold text-navy-800">
                  1. Fine Pitch Matching Logaritmik: {tinnitusPitchHz} Hz
                </p>
                <input
                  type="range"
                  min={logMin}
                  max={logMax}
                  step={0.02}
                  value={logVal}
                  onChange={(e) => {
                    const hz = Math.round(Math.pow(2, Number(e.target.value)) / 25) * 25;
                    setTinnitusPitchHz(Math.max(250, Math.min(12000, hz)));
                  }}
                  className="w-full"
                />
                <div className="flex flex-wrap gap-1.5">
                  {TINNITUS_PITCH_PRESETS_HZ.map((hz) => (
                    <button
                      key={hz}
                      type="button"
                      onClick={() => setTinnitusPitchHz(hz)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                        tinnitusPitchHz === hz
                          ? 'border-sky-600 bg-sky-600 text-white'
                          : 'border-slate-200 bg-white text-navy-800'
                      }`}
                    >
                      {hz} Hz
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {(['right', 'left', 'both'] as const).map((side) => (
                    <button
                      key={side}
                      type="button"
                      onClick={() => setTinnitusEar(side)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                        tinnitusEar === side
                          ? 'border-sky-600 bg-sky-600 text-white'
                          : 'border-slate-200 bg-white text-navy-800'
                      }`}
                    >
                      {side === 'right' ? 'Kanan' : side === 'left' ? 'Kiri' : 'Keduanya'}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      playTone(Math.max(250, Math.round(tinnitusPitchHz / 2)), tinnitusEar, 0.14, 0.85)
                    }
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-navy-800"
                  >
                    Cek 0.5× ({Math.max(250, Math.round(tinnitusPitchHz / 2))} Hz)
                  </button>
                  <button
                    type="button"
                    onClick={() => playTone(tinnitusPitchHz, tinnitusEar, 0.14, 0.85)}
                    className="rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-bold text-white"
                  >
                    Putar 1× ({tinnitusPitchHz} Hz)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      playTone(Math.min(12000, tinnitusPitchHz * 2), tinnitusEar, 0.14, 0.85)
                    }
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-navy-800"
                  >
                    Cek 2× ({Math.min(12000, tinnitusPitchHz * 2)} Hz)
                  </button>
                </div>
              </div>

              <div className="space-y-3 border-t border-slate-200 pt-4">
                <div className="flex items-center justify-between text-xs font-bold text-navy-800">
                  <span>2. Kuesioner THI-25 · Halaman {thiPage + 1}/5</span>
                  <span>{Object.keys(thiAnswers).length}/25 terjawab</span>
                </div>
                {pageQuestions.map((q) => (
                  <div
                    key={q.number}
                    className="space-y-2 rounded-xl border border-sky-200/70 bg-slate-50/70 p-3.5"
                  >
                    <p className="text-sm text-navy-800">
                      {q.number}. {q.text}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          [0, 'Tidak (0)'],
                          [2, 'Kadang (2)'],
                          [4, 'Ya (4)'],
                        ] as const
                      ).map(([val, lbl]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() =>
                            setThiAnswers((prev) => ({ ...prev, [q.number]: val }))
                          }
                          className={`rounded-lg border px-3 py-1 text-xs font-semibold ${
                            thiAnswers[q.number] === val
                              ? 'border-navy-800 bg-navy-800 text-white'
                              : 'border-slate-200 bg-white text-navy-800'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={thiPage === 0}
                    onClick={() => setThiPage((p) => Math.max(0, p - 1))}
                    className="flex-1 rounded-xl border border-slate-300 py-2 text-xs font-semibold text-navy-800 disabled:opacity-40"
                  >
                    Sebelumnya
                  </button>
                  <button
                    type="button"
                    disabled={thiPage >= 4}
                    onClick={() => setThiPage((p) => Math.min(4, p + 1))}
                    className="flex-1 rounded-xl border border-slate-300 py-2 text-xs font-semibold text-navy-800 disabled:opacity-40"
                  >
                    Berikutnya
                  </button>
                </div>

                <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4">
                  <p className="text-sm font-bold text-navy-800">
                    Skor THI-25: {thiEval.totalScore}/100 · {thiEval.gradeLabel}
                  </p>
                  <p className="mt-1 text-xs text-text-body">{thiEval.summary}</p>
                </div>

                <BarComparisonChart
                  title="Subskala THI-25 (Fungsional · Emosional · Katastropik)"
                  items={[
                    {
                      label: 'Fungsional (11 butir)',
                      value: thiEval.functionalScore,
                      maxValue: 44,
                      valueText: `${thiEval.functionalScore}/44`,
                      colorClass: 'bg-sky-600',
                    },
                    {
                      label: 'Emosional (9 butir)',
                      value: thiEval.emotionalScore,
                      maxValue: 36,
                      valueText: `${thiEval.emotionalScore}/36`,
                      colorClass: 'bg-teal-600',
                    },
                    {
                      label: 'Katastropik (5 butir)',
                      value: thiEval.catastrophicScore,
                      maxValue: 20,
                      valueText: `${thiEval.catastrophicScore}/20`,
                      colorClass: 'bg-rose-600',
                    },
                  ]}
                />
              </div>
            </div>
          ) : null}

          <button
            type="button"
            disabled={tinnitusSaving}
            onClick={() => void saveTinnitus()}
            className="rounded-xl bg-sky-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-50"
          >
            Simpan Skrining Tinnitus
          </button>
          {tinnitusStatus ? <p className="text-xs text-text-muted">{tinnitusStatus}</p> : null}
        </FrostedGlassCard>
      ) : null}

      <FrostedGlassCard padding="p-5" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-navy-800">Riwayat Skrining Pendengaran</h2>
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
            Klik &ldquo;Muat riwayat&rdquo; untuk melihat hasil nada murni &amp; Digits-in-Noise tersimpan.
          </p>
        ) : history.length === 0 && dinHistory.length === 0 ? (
          <p className="text-xs text-text-muted">Belum ada riwayat skrining pendengaran.</p>
        ) : (
          <ul className="divide-y divide-slate-200/70">
            {history.slice(0, 4).map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-2">
                <div>
                  <p className="text-sm font-medium text-navy-800">
                    Nada Murni · Kanan:{' '}
                    {Array.isArray(item.result.right_heard_hz)
                      ? item.result.right_heard_hz.length
                      : 0}
                    /7 · Kiri:{' '}
                    {Array.isArray(item.result.left_heard_hz)
                      ? item.result.left_heard_hz.length
                      : 0}
                    /7 frekuensi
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
            ))}
            {dinHistory.slice(0, 4).map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-2">
                <div>
                  <p className="text-sm font-medium text-navy-800">
                    Digits-in-Noise · Skor {String(item.result.indicative_score_0_100 ?? '-')}/100 ·
                    SRT {String(item.result.srt_rel_db ?? '-')} dB rel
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
            ))}
          </ul>
        )}
      </FrostedGlassCard>
    </div>
  );
}
