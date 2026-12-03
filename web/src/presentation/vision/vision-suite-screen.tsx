'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  REFERENCE_CARD_WIDTH_MM,
  readDisplayCalibration,
} from '@/data/measurements/display-calibration-store';
import {
  createUuidV4,
  listMeasurementRecords,
  saveMeasurementRecord,
} from '@/data/measurements/measurement-client';
import {
  AMSLER_GRID_DIMENSION,
  CONTRAST_LOG_CS_LEVELS,
  JAEGER_LEVELS,
  JAEGER_PASSAGES,
  SLOAN_CONTRAST_LETTERS,
  buildContrastLetterChoices,
  buildJaegerChoices,
  buildVisualFieldSchedule,
  computePelliRobsonLogCs,
  contrastGrayChannel,
  jaegerFontSizePx,
  summarizeAmslerGrid,
  summarizeDuochromeTrials,
  summarizeVisualField,
  type AmslerMarkType,
  type DuochromePref,
  type VisualFieldScheduleItem,
  type VisualFieldSummary,
  type VisualFieldTrial,
} from '@/domain/services/vision-suite';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import {
  BarComparisonChart,
  QuadrantHeatmapChart,
} from '@/presentation/components/screening-charts';
import {
  ScreeningResultCard,
  ScreeningStageStepper,
  type MethodologyReference,
} from '@/presentation/components/screening-flow-shell';

type VisionTab = 'contrast' | 'amsler' | 'jaeger' | 'duochrome' | 'visual_field';

const METHODOLOGY: MethodologyReference = {
  title: 'Pemeriksaan Mandiri Penglihatan Tambahan (5 Modul)',
  protocolSummary:
    'Tugas interaktif buatan BantuSehat untuk kontras, distorsi pusat (grid Amsler), baca dekat, duokrom, dan deteksi stimulus sederhana.',
  metricNotes: 'Skor menunjukkan jawaban pada tugas ini saja. Tidak ada ambang diagnosis tervalidasi untuk versi digital BantuSehat.',
  validationStatus:
    'Protokol dan tampilan digital suite ini belum divalidasi terhadap pemeriksaan klinis. Skor, kontrol fiksasi, dan koreksi gamma tidak sama dengan akurasi klinis.',
  citations: [
    'Pelli DG, Robson JG. Clin Vision Sci. 1988.',
    'Amsler M. Br J Ophthalmol. 1953.',
  ],
  limitations: 'Bukan pemeriksaan mata atau perimetri klinis. Layar tidak dikalibrasi fotometer; tugas ini tidak dapat menyingkirkan glaukoma, gangguan makula, atau kelainan refraksi.',
};

function nowMs(): number {
  return Date.now();
}

function pickRandomSloan(): string {
  const idx = Math.floor(Math.random() * SLOAN_CONTRAST_LETTERS.length);
  return SLOAN_CONTRAST_LETTERS[idx] ?? 'C';
}

function randomSeed(): number {
  return Math.floor(Math.random() * 100000);
}

export function VisionSuiteScreen() {
  const [activeTab, setActiveTab] = useState<VisionTab>('contrast');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Exploratory screen-contrast task
  const [csEye, setCsEye] = useState<0 | 1>(0);
  const [csTripletIdx, setCsTripletIdx] = useState(0);
  const [csLetterPos, setCsLetterPos] = useState(0);
  const [csTripletCorrect, setCsTripletCorrect] = useState(0);
  const [csRightTriplets, setCsRightTriplets] = useState<number[]>([]);
  const [csLeftTriplets, setCsLeftTriplets] = useState<number[]>([]);
  const [csLetter, setCsLetter] = useState('C');
  const [csChoices, setCsChoices] = useState<string[]>(['C', 'D', 'H', 'K', 'N', 'R']);
  const [csRightLogCs, setCsRightLogCs] = useState(0);
  const [csLeftLogCs, setCsLeftLogCs] = useState(0);
  const [csDone, setCsDone] = useState(false);

  // Amsler 20x20
  const [amslerEye, setAmslerEye] = useState<0 | 1>(0);
  const [amslerUsesLens, setAmslerUsesLens] = useState(false);
  const [amslerInverted, setAmslerInverted] = useState(false);
  const [amslerShowGhost, setAmslerShowGhost] = useState(true);
  const [amslerBrush, setAmslerBrush] = useState<AmslerMarkType>('wavy');
  const [amslerRightMarks, setAmslerRightMarks] = useState<Record<string, AmslerMarkType>>({});
  const [amslerLeftMarks, setAmslerLeftMarks] = useState<Record<string, AmslerMarkType>>({});
  const [amslerGhostRight, setAmslerGhostRight] = useState<string[]>([]);
  const [amslerGhostLeft, setAmslerGhostLeft] = useState<string[]>([]);
  const [amslerDone, setAmslerDone] = useState(false);

  // Jaeger 4-AFC
  const [calibrationWidthPx, setCalibrationWidthPx] = useState(320);
  const [savedPpm, setSavedPpm] = useState<number | null>(null);
  const [jaegerEye, setJaegerEye] = useState<0 | 1>(0);
  const [jaegerStepIdx, setJaegerStepIdx] = useState(0);
  const [jaegerRight, setJaegerRight] = useState<number | null>(null);
  const [jaegerLeft, setJaegerLeft] = useState<number | null>(null);
  const [jaegerDone, setJaegerDone] = useState(false);

  // Duochrome 3-Trial
  const [duoRightTrials, setDuoRightTrials] = useState<DuochromePref[]>([]);
  const [duoLeftTrials, setDuoLeftTrials] = useState<DuochromePref[]>([]);
  const [duoSwapped, setDuoSwapped] = useState(false);
  const [duoDone, setDuoDone] = useState(false);

  const csIdRef = useRef<string | null>(null);
  const amslerIdRef = useRef<string | null>(null);
  const jaegerIdRef = useRef<string | null>(null);
  const duoIdRef = useRef<string | null>(null);
  const vfIdRef = useRef<string | null>(null);
  const vfRightSummaryRef = useRef<VisualFieldSummary | null>(null);

  // Visual Field 20-Trial
  const [vfEye, setVfEye] = useState<0 | 1>(0);
  const [vfRunning, setVfRunning] = useState(false);
  const [vfDone, setVfDone] = useState(false);
  const [vfTrialIdx, setVfTrialIdx] = useState(0);
  const [vfCurrentItem, setVfCurrentItem] = useState<VisualFieldScheduleItem | null>(null);
  const [vfFixFlash, setVfFixFlash] = useState(false);
  const [vfRightSummary, setVfRightSummary] = useState<VisualFieldSummary | null>(null);
  const [vfLeftSummary, setVfLeftSummary] = useState<VisualFieldSummary | null>(null);

  const vfScheduleRef = useRef<VisualFieldScheduleItem[]>([]);
  const vfTrialsRef = useRef<VisualFieldTrial[]>([]);
  const vfShownAtRef = useRef<number>(0);
  const vfRespondedRef = useRef<boolean>(false);
  const vfFpRef = useRef<number>(0);
  const vfFixLossRef = useRef<number>(0);
  const vfTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const vfHideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      const cal = readDisplayCalibration();
      if (!cancelled && cal) setSavedPpm(cal.pixelsPerMm);
    });
    listMeasurementRecords('amsler_grid', 1)
      .then((rows) => {
        if (cancelled) return;
        const first = rows[0];
        if (!first) return;
        const rCells = first.result.right_distorted_cells;
        const lCells = first.result.left_distorted_cells;
        if (Array.isArray(rCells)) setAmslerGhostRight(rCells.map(String));
        if (Array.isArray(lCells)) setAmslerGhostLeft(lCells.map(String));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (vfTimeoutRef.current) clearTimeout(vfTimeoutRef.current);
      if (vfHideTimeoutRef.current) clearTimeout(vfHideTimeoutRef.current);
    };
  }, []);

  const persistMeasurement = async (
    instrumentId: string,
    sourceType: string,
    result: Record<string, unknown>,
    label: string,
    extraMeta?: Record<string, unknown>,
    qualityStatus: 'indicative' | 'fair' = 'indicative',
    idOverride?: string,
  ): Promise<boolean> => {
    setSaving(true);
    setSaveMessage(null);
    setSaveError(null);
    try {
      await saveMeasurementRecord({
        id: idOverride ?? createUuidV4(),
        instrument_id: instrumentId,
        source_type: sourceType,
        measured_at: new Date().toISOString(),
        protocol_version: 'vision-suite-v2.0',
        algorithm_version: 'vision-psychometric-2.0',
        quality_status: qualityStatus,
        result,
        metadata: {
          platform: 'web',
          protocol_note: 'Pemeriksaan penglihatan lanjutan v2 bersifat indikatif non-diagnostik.',
          ...extraMeta,
        },
      });
      setSaveMessage(`Hasil ${label} tersimpan.`);
      return true;
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan hasil.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  // Contrast handlers
  const nextContrastPrompt = () => {
    const letter = pickRandomSloan();
    setCsLetter(letter);
    setCsChoices(buildContrastLetterChoices(letter, randomSeed()));
  };

  const finishContrastEye = (
    eye: 0 | 1,
    rightList: number[],
    leftList: number[],
  ) => {
    if (eye === 0) {
      setCsRightLogCs(computePelliRobsonLogCs(rightList));
      setCsEye(1);
      setCsTripletIdx(0);
      setCsLetterPos(0);
      setCsTripletCorrect(0);
      nextContrastPrompt();
    } else {
      const rLog = computePelliRobsonLogCs(rightList);
      const lLog = computePelliRobsonLogCs(leftList);
      setCsRightLogCs(rLog);
      setCsLeftLogCs(lLog);
      setCsDone(true);
      const id = (csIdRef.current ??= createUuidV4());
      void persistMeasurement(
        'contrast_sensitivity',
        'contrast_plate_response',
        { right_log_cs: rLog, left_log_cs: lLog },
        'Sensitivitas Kontras',
        { gamma_corrected: true, protocol_mode: 'pelli_robson_6afc' },
        'indicative',
        id,
      );
    }
  };

  const handleContrastChoice = (chosen: string | null) => {
    if (chosen === null) {
      const nextRight = csEye === 0 ? [...csRightTriplets, csTripletCorrect] : csRightTriplets;
      const nextLeft = csEye === 1 ? [...csLeftTriplets, csTripletCorrect] : csLeftTriplets;
      setCsRightTriplets(nextRight);
      setCsLeftTriplets(nextLeft);
      finishContrastEye(csEye, nextRight, nextLeft);
      return;
    }
    const nextCorrect = csTripletCorrect + (chosen === csLetter ? 1 : 0);
    if (csLetterPos < 2) {
      setCsTripletCorrect(nextCorrect);
      setCsLetterPos(csLetterPos + 1);
      nextContrastPrompt();
      return;
    }
    const nextRight = csEye === 0 ? [...csRightTriplets, nextCorrect] : csRightTriplets;
    const nextLeft = csEye === 1 ? [...csLeftTriplets, nextCorrect] : csLeftTriplets;
    setCsRightTriplets(nextRight);
    setCsLeftTriplets(nextLeft);
    setCsLetterPos(0);
    setCsTripletCorrect(0);
    if (nextCorrect >= 2 && csTripletIdx + 1 < CONTRAST_LOG_CS_LEVELS.length) {
      setCsTripletIdx(csTripletIdx + 1);
      nextContrastPrompt();
    } else {
      finishContrastEye(csEye, nextRight, nextLeft);
    }
  };

  const resetContrast = () => {
    csIdRef.current = null;
    setCsEye(0);
    setCsTripletIdx(0);
    setCsLetterPos(0);
    setCsTripletCorrect(0);
    setCsRightTriplets([]);
    setCsLeftTriplets([]);
    setCsRightLogCs(0);
    setCsLeftLogCs(0);
    setCsDone(false);
    nextContrastPrompt();
  };

  // Amsler toggle
  const toggleAmslerCell = (key: string) => {
    const setter = amslerEye === 0 ? setAmslerRightMarks : setAmslerLeftMarks;
    setter((prev) => {
      const next = { ...prev };
      if (next[key]) delete next[key];
      else next[key] = amslerBrush;
      return next;
    });
  };

  // Jaeger 4-AFC
  const pixelsPerMm = savedPpm ?? calibrationWidthPx / REFERENCE_CARD_WIDTH_MM;
  const handleJaegerOption = (option: string | null) => {
    const j = JAEGER_LEVELS[jaegerStepIdx] ?? 14;
    const passage = JAEGER_PASSAGES[j];
    const ok = option !== null && passage !== undefined && option === passage.keyword;
    let nextRight = jaegerRight;
    let nextLeft = jaegerLeft;
    if (ok) {
      if (jaegerEye === 0) {
        nextRight = j;
        setJaegerRight(j);
      } else {
        nextLeft = j;
        setJaegerLeft(j);
      }
      if (jaegerStepIdx + 1 < JAEGER_LEVELS.length) {
        setJaegerStepIdx(jaegerStepIdx + 1);
        return;
      }
    }
    if (jaegerEye === 0) {
      setJaegerEye(1);
      setJaegerStepIdx(0);
    } else {
      setJaegerDone(true);
      const id = (jaegerIdRef.current ??= createUuidV4());
      void persistMeasurement(
        'near_vision_jaeger',
        'jaeger_response',
        {
          right_best_j: nextRight ?? 15,
          left_best_j: nextLeft ?? 15,
          pixels_per_mm: Number(pixelsPerMm.toFixed(2)),
        },
        'Baca Dekat Jaeger',
        undefined,
        'indicative',
        id,
      );
    }
  };

  // Visual Field 20-trial
  const runVfTrial = (eye: 0 | 1, idx: number) => {
    const schedule = vfScheduleRef.current;
    if (idx >= schedule.length) {
      const summary = summarizeVisualField(
        vfTrialsRef.current,
        vfFpRef.current,
        vfFixLossRef.current,
      );
      setVfRunning(false);
      setVfCurrentItem(null);
      setVfFixFlash(false);
      if (eye === 0) {
        vfRightSummaryRef.current = summary;
        setVfRightSummary(summary);
        setVfEye(1);
      } else {
        setVfLeftSummary(summary);
        setVfDone(true);
        const r = vfRightSummaryRef.current ?? summary;
        const l = summary;
        const rel: 'low' | 'medium' | 'high' =
          r.reliabilityGrade === 'low' || l.reliabilityGrade === 'low'
            ? 'low'
            : r.reliabilityGrade === 'medium' || l.reliabilityGrade === 'medium'
              ? 'medium'
              : 'high';
        const id = (vfIdRef.current ??= createUuidV4());
        void persistMeasurement(
          'visual_field_screening',
          'visual_field_response',
          {
            right_missed: r.missedCount,
            left_missed: l.missedCount,
            right_false_positives: r.falsePositives,
            left_false_positives: l.falsePositives,
            right_fixation_losses: r.fixationLosses,
            left_fixation_losses: l.fixationLosses,
          },
          'Lapang Pandang',
          { reliability_grade: rel },
          rel === 'low' ? 'fair' : 'indicative',
          id,
        );
      }
      return;
    }
    const item = schedule[idx];
    if (!item) return;

    vfTimeoutRef.current = setTimeout(() => {
      vfRespondedRef.current = false;
      vfShownAtRef.current = nowMs();
      setVfCurrentItem(item);
      setVfFixFlash(item.kind === 'fixation_catch');

      vfHideTimeoutRef.current = setTimeout(() => {
        if (!vfRespondedRef.current) {
          if (item.kind === 'stimulus' && item.quadrant) {
            vfTrialsRef.current.push({ quadrant: item.quadrant, seen: false, rtMs: null });
          } else if (item.kind === 'fixation_catch') {
            vfFixLossRef.current += 1;
          }
        }
        setVfCurrentItem(null);
        setVfFixFlash(false);
        setVfTrialIdx(idx + 1);
        runVfTrial(eye, idx + 1);
      }, 1150);
    }, item.delayMs);
  };

  const startVisualField = (eye: 0 | 1) => {
    if (vfTimeoutRef.current) clearTimeout(vfTimeoutRef.current);
    if (vfHideTimeoutRef.current) clearTimeout(vfHideTimeoutRef.current);
    vfScheduleRef.current = buildVisualFieldSchedule(randomSeed());
    vfTrialsRef.current = [];
    vfFpRef.current = 0;
    vfFixLossRef.current = 0;
    setVfEye(eye);
    setVfDone(false);
    setVfRunning(true);
    setVfTrialIdx(0);
    setVfCurrentItem(null);
    setVfFixFlash(false);
    runVfTrial(eye, 0);
  };

  const tapVisualField = (fixationBtn: boolean) => {
    if (!vfRunning || vfRespondedRef.current) return;
    vfRespondedRef.current = true;
    const item = vfCurrentItem;
    if (!item || item.kind === 'blank_catch') {
      vfFpRef.current += 1;
      return;
    }
    if (item.kind === 'fixation_catch') {
      if (!fixationBtn) vfFixLossRef.current += 1;
      setVfFixFlash(false);
      return;
    }
    if (item.quadrant) {
      const rt = Math.max(50, nowMs() - vfShownAtRef.current);
      vfTrialsRef.current.push({ quadrant: item.quadrant, seen: true, rtMs: rt });
      setVfCurrentItem(null);
    }
  };

  const currentLogCs = CONTRAST_LOG_CS_LEVELS[csTripletIdx] ?? 0;
  const currentGray = contrastGrayChannel(currentLogCs);
  const activeAmsler = amslerEye === 0 ? amslerRightMarks : amslerLeftMarks;
  const activeGhost = amslerEye === 0 ? amslerGhostRight : amslerGhostLeft;
  const rightAmslerSum = summarizeAmslerGrid(amslerRightMarks);
  const leftAmslerSum = summarizeAmslerGrid(amslerLeftMarks);

  const currentJaegerLevel = JAEGER_LEVELS[jaegerStepIdx] ?? 14;
  const currentPassage = JAEGER_PASSAGES[currentJaegerLevel] ?? JAEGER_PASSAGES[14]!;

  const rightDuoSum = summarizeDuochromeTrials(
    duoRightTrials.length === 0 ? ['equal'] : duoRightTrials,
  );
  const leftDuoSum = summarizeDuochromeTrials(
    duoLeftTrials.length === 0 ? ['equal'] : duoLeftTrials,
  );

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-sky-700">
            Penglihatan Lanjutan · 5 Modul Psikometrik
          </p>
          <h1 className="text-2xl font-bold text-navy-800">Tes Penglihatan Lanjutan</h1>
        </div>
        <Link
          href="/app/deteksi-dini"
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-navy-800 hover:bg-slate-50"
        >
          Katalog Tes
        </Link>
      </div>

      <ScreeningStageStepper
        current={
          (activeTab === 'contrast' && csDone) ||
          (activeTab === 'amsler' && amslerDone) ||
          (activeTab === 'jaeger' && jaegerDone) ||
          (activeTab === 'duochrome' && duoDone) ||
          (activeTab === 'visual_field' && vfDone)
            ? 'result'
            : 'active'
        }
        methodology={METHODOLOGY}
        includePractice={false}
      />

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['contrast', 'Sensitivitas Kontras'],
            ['amsler', 'Amsler Grid'],
            ['jaeger', 'Baca Dekat (Jaeger)'],
            ['duochrome', 'Duokrom'],
            ['visual_field', 'Lapang Pandang'],
          ] as const
        ).map(([tabId, label]) => (
          <button
            key={tabId}
            type="button"
            onClick={() => {
              setActiveTab(tabId);
              setSaveMessage(null);
              setSaveError(null);
            }}
            className={`rounded-full px-4 py-2 text-xs font-bold transition ${
              activeTab === tabId
                ? 'bg-navy-800 text-white'
                : 'border border-sky-200 bg-white text-navy-800 hover:bg-sky-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {saveMessage ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
          {saveMessage}
        </div>
      ) : null}
      {saveError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
          {saveError}
        </div>
      ) : null}

      {activeTab === 'contrast' ? (
        csDone ? (
          (() => {
            const minLogCs = Math.min(csRightLogCs, csLeftLogCs);
            const csStatus =
              minLogCs >= 1.5 ? 'normal' : minLogCs >= 1.2 ? 'monitor' : 'consult';
            const csInterpretation =
              csStatus === 'normal'
                ? `Skor kontras aplikasi kedua mata (Ka ${csRightLogCs.toFixed(2)}, Ki ${csLeftLogCs.toFixed(2)}) berada pada rentang baik (≥ 1.50). Tetap periksa mata bila pandangan terasa berkabut atau silau.`
                : csStatus === 'monitor'
                  ? `Salah satu mata mencatat sensitivitas kontras ${csRightLogCs < csLeftLogCs ? 'Kanan' : 'Kiri'} (${minLogCs.toFixed(2)}) sedikit menurun (1.20–1.49). Ulangi di ruangan dengan pencahayaan merata tanpa silau layar.`
                  : `Sensitivitas kontras di salah satu mata (${minLogCs.toFixed(2)}) berada di bawah ambang 1.20. Kondisi ini dapat menyertai kekeruhan lensa atau gangguan retina/saraf optik; periksakan ke dokter mata.`;
            return (
              <ScreeningResultCard
                title="Tugas Persepsi Kontras (Eksploratif)"
                status={csStatus}
                reliability="medium"
                reliabilityNote="Jawaban tugas layar; bukan pengukuran kontras klinis"
                metrics={[
                  { label: 'Mata Kanan', value: `${csRightLogCs.toFixed(2)} logCS` },
                  { label: 'Mata Kiri', value: `${csLeftLogCs.toFixed(2)} logCS` },
                ]}
                chart={
                  <BarComparisonChart
                    title="Skor tugas aplikasi per mata"
                    items={[
                      { label: 'Mata Kanan', value: csRightLogCs, maxValue: 2.1, valueText: csRightLogCs.toFixed(2), colorClass: 'bg-sky-600' },
                      { label: 'Mata Kiri', value: csLeftLogCs, maxValue: 2.1, valueText: csLeftLogCs.toFixed(2), colorClass: 'bg-navy-800' },
                    ]}
                  />
                }
                interpretation={csInterpretation}
                whenToSeeDoctor="Periksakan ke tenaga kesehatan mata jika penglihatan terasa berkabut, silau di malam hari, atau warna tampak berubah."
                shareableSummary={`Tugas Persepsi Kontras BantuSehat: Ka ${csRightLogCs.toFixed(2)} · Ki ${csLeftLogCs.toFixed(2)}`}
                saving={saving}
                saveError={saveError}
                onRetrySave={() => {
                  const id = (csIdRef.current ??= createUuidV4());
                  void persistMeasurement(
                    'contrast_sensitivity',
                    'contrast_plate_response',
                    { right_log_cs: csRightLogCs, left_log_cs: csLeftLogCs },
                    'Sensitivitas Kontras',
                    { gamma_corrected: true, protocol_mode: 'pelli_robson_6afc' },
                    'indicative',
                    id,
                  );
                }}
                onRetake={resetContrast}
                chatHandoff={{
                  instrumentTab: 'contrast_sensitivity',
                  instrumentLabel: 'Tes Sensitivitas Kontras',
                  summary: `Ka ${csRightLogCs.toFixed(2)} logCS · Ki ${csLeftLogCs.toFixed(2)} logCS`,
                  measurementId: csIdRef.current ?? undefined,
                }}
              />
            );
          })()
        ) : (
          <FrostedGlassCard padding="p-6" className="space-y-4">
            <h2 className="text-lg font-bold text-navy-800">
              Tugas Persepsi Kontras (Eksploratif)
            </h2>
            <p className="text-xs font-semibold text-sky-700">
              Mata {csEye === 0 ? 'Kanan' : 'Kiri'} · Tingkat stimulus {currentLogCs.toFixed(2)} · Huruf {csLetterPos + 1}/3
            </p>
            <div className="flex h-40 items-center justify-center rounded-2xl border border-sky-200 bg-white">
              <span
                style={{
                  fontSize: '76px',
                  fontWeight: 800,
                  color: `rgb(${currentGray}, ${currentGray}, ${currentGray})`,
                }}
              >
                {csLetter}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {csChoices.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => handleContrastChoice(ch)}
                  className="h-12 rounded-xl border border-sky-200 bg-white text-lg font-extrabold text-navy-800 hover:bg-sky-50"
                >
                  {ch}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => handleContrastChoice(null)}
              className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              Tidak Terlihat (Akhiri Mata Ini)
            </button>
          </FrostedGlassCard>
        )
      ) : null}

      {activeTab === 'amsler' ? (
        amslerDone ? (
          (() => {
            const totalMarked = rightAmslerSum.markedCount + leftAmslerSum.markedCount;
            const amslerStatus = totalMarked === 0 ? 'normal' : 'consult';
            const amslerInterp =
              totalMarked === 0
                ? 'Tidak ada distorsi atau bercak hilang yang ditandai pada kedua mata. Ulangi secara berkala terutama bila memiliki faktor risiko makula.'
                : `Terdapat area tertandai (Kanan: ${rightAmslerSum.markedCount} sel, Kiri: ${leftAmslerSum.markedCount} sel). Garis bergelombang atau bercak hilang di pusat pandang perlu evaluasi dokter spesialis mata.`;
            const amslerSummaryText = `Ka ${rightAmslerSum.isNormal ? 'Normal' : `${rightAmslerSum.markedCount} sel`} · Ki ${leftAmslerSum.isNormal ? 'Normal' : `${leftAmslerSum.markedCount} sel`}`;
            return (
              <ScreeningResultCard
                title="Amsler Grid (Makula Sentral · 20×20)"
                status={amslerStatus}
                reliability="medium"
                reliabilityNote="Pelaporan mandiri pada grid layar 20×20 jarak ~30 cm"
                metrics={[
                  {
                    label: 'Mata Kanan',
                    value: rightAmslerSum.isNormal ? 'Normal' : `${rightAmslerSum.markedCount} sel`,
                    sublabel: rightAmslerSum.isNormal ? '0% grid' : `${rightAmslerSum.affectedPct}% grid`,
                  },
                  {
                    label: 'Mata Kiri',
                    value: leftAmslerSum.isNormal ? 'Normal' : `${leftAmslerSum.markedCount} sel`,
                    sublabel: leftAmslerSum.isNormal ? '0% grid' : `${leftAmslerSum.affectedPct}% grid`,
                  },
                  {
                    label: 'Kacamata Koreksi',
                    value: amslerUsesLens ? 'Dipakai' : 'Tidak',
                  },
                ]}
                interpretation={amslerInterp}
                whenToSeeDoctor="Segera konsultasi ke dokter mata bila garis lurus tampak bergelombang, terputus, atau muncul bercak gelap mendadak di pusat penglihatan."
                shareableSummary={`Amsler Grid 20×20: ${amslerSummaryText}`}
                saving={saving}
                saveError={saveError}
                onRetrySave={() => {
                  const id = (amslerIdRef.current ??= createUuidV4());
                  void persistMeasurement(
                    'amsler_grid',
                    'amsler_grid_response',
                    {
                      right_normal: rightAmslerSum.isNormal,
                      left_normal: leftAmslerSum.isNormal,
                      right_distorted_cells: Object.keys(amslerRightMarks),
                      left_distorted_cells: Object.keys(amslerLeftMarks),
                      right_marks_by_type: rightAmslerSum.marksByType,
                      left_marks_by_type: leftAmslerSum.marksByType,
                      uses_corrective_lens: amslerUsesLens,
                    },
                    'Amsler Grid 20×20',
                    { viewing_distance_cm: 30, protocol_mode: 'amsler_20x20' },
                    'indicative',
                    id,
                  );
                }}
                onRetake={() => {
                  amslerIdRef.current = null;
                  setAmslerRightMarks({});
                  setAmslerLeftMarks({});
                  setAmslerDone(false);
                }}
                chatHandoff={{
                  instrumentTab: 'amsler_grid',
                  instrumentLabel: 'Tes Amsler Grid 20×20',
                  summary: amslerSummaryText,
                  measurementId: amslerIdRef.current ?? undefined,
                }}
              />
            );
          })()
        ) : (
          <FrostedGlassCard padding="p-6" className="space-y-4">
            <h2 className="text-lg font-bold text-navy-800">Amsler Grid (Makula Sentral) · 20×20</h2>
            <p className="text-xs text-text-muted">
              Fokus pada titik merah tepat di pusat grid pada jarak ~30 cm. Tandai area yang tampak bergelombang, hilang, atau buram.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {([0, 1] as const).map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setAmslerEye(e)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                    amslerEye === e ? 'bg-navy-800 text-white' : 'border border-sky-200 bg-white text-navy-800'
                  }`}
                >
                  {e === 0 ? 'Mata Kanan' : 'Mata Kiri'}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setAmslerInverted((v) => !v)}
                className="rounded-xl border border-sky-200 bg-white px-3 py-1.5 text-xs font-bold text-navy-800"
              >
                {amslerInverted ? 'Mode Putih' : 'Mode Inverted Gelap'}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['wavy', 'Bergelombang'],
                  ['scotoma', 'Bercak Hilang'],
                  ['blur', 'Buram/Mengecil'],
                ] as const
              ).map(([b, lbl]) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setAmslerBrush(b)}
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    amslerBrush === b ? 'bg-sky-700 text-white' : 'border border-sky-200 bg-white text-navy-800'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-navy-800">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={amslerUsesLens}
                  onChange={(e) => setAmslerUsesLens(e.target.checked)}
                />
                Memakai kacamata koreksi
              </label>
              {activeGhost.length > 0 ? (
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={amslerShowGhost}
                    onChange={(e) => setAmslerShowGhost(e.target.checked)}
                  />
                  Ghost Overlay riwayat ({activeGhost.length} sel)
                </label>
              ) : null}
            </div>
            <div className="relative mx-auto w-[300px]">
              <div
                className="grid border border-slate-700"
                style={{ gridTemplateColumns: `repeat(${AMSLER_GRID_DIMENSION}, minmax(0, 1fr))` }}
              >
                {Array.from({ length: AMSLER_GRID_DIMENSION * AMSLER_GRID_DIMENSION }, (_, idx) => {
                  const r = Math.floor(idx / AMSLER_GRID_DIMENSION);
                  const c = idx % AMSLER_GRID_DIMENSION;
                  const key = `R${r}C${c}`;
                  const mark = activeAmsler[key];
                  const isGhost = amslerShowGhost && activeGhost.includes(key);
                  const bg =
                    mark === 'wavy'
                      ? 'bg-amber-400'
                      : mark === 'scotoma'
                        ? 'bg-rose-500'
                        : mark === 'blur'
                          ? 'bg-slate-400'
                          : isGhost
                            ? 'bg-purple-200'
                            : amslerInverted
                              ? 'bg-black'
                              : 'bg-white';
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-label={`Sel ${key}`}
                      onClick={() => toggleAmslerCell(key)}
                      className={`h-[15px] w-[15px] border ${amslerInverted ? 'border-slate-600' : 'border-slate-400/70'} ${bg}`}
                    />
                  );
                })}
              </div>
              <span className="pointer-events-none absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white bg-rose-600" />
            </div>
            <p className="text-xs font-semibold text-navy-800">
              Kanan: {rightAmslerSum.isNormal ? 'Tidak ada bagian ditandai' : `${rightAmslerSum.markedCount} sel ditandai`} · Kiri:{' '}
              {leftAmslerSum.isNormal ? 'Tidak ada bagian ditandai' : `${leftAmslerSum.markedCount} sel ditandai`}
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  if (amslerEye === 0) setAmslerRightMarks({});
                  else setAmslerLeftMarks({});
                }}
                className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-navy-800 hover:bg-slate-50"
              >
                Bersihkan
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  const id = (amslerIdRef.current ??= createUuidV4());
                  setAmslerDone(true);
                  void persistMeasurement(
                    'amsler_grid',
                    'amsler_grid_response',
                    {
                      right_normal: rightAmslerSum.isNormal,
                      left_normal: leftAmslerSum.isNormal,
                      right_distorted_cells: Object.keys(amslerRightMarks),
                      left_distorted_cells: Object.keys(amslerLeftMarks),
                      right_marks_by_type: rightAmslerSum.marksByType,
                      left_marks_by_type: leftAmslerSum.marksByType,
                      uses_corrective_lens: amslerUsesLens,
                    },
                    'Amsler Grid 20×20',
                    { viewing_distance_cm: 30, protocol_mode: 'amsler_20x20' },
                    'indicative',
                    id,
                  );
                }}
                className="col-span-2 rounded-xl bg-navy-800 px-4 py-3 text-sm font-bold text-white hover:bg-navy-700 disabled:opacity-50"
              >
                Simpan &amp; Lihat Hasil
              </button>
            </div>
          </FrostedGlassCard>
        )
      ) : null}

      {activeTab === 'jaeger' ? (
        jaegerDone ? (
          (() => {
            const rLabel = jaegerRight === null ? '> J14' : `J${jaegerRight}`;
            const lLabel = jaegerLeft === null ? '> J14' : `J${jaegerLeft}`;
            const jaegerStatus =
              jaegerRight !== null && jaegerLeft !== null && jaegerRight <= 2 && jaegerLeft <= 2
                ? 'normal'
                : jaegerRight !== null && jaegerLeft !== null && jaegerRight <= 5 && jaegerLeft <= 5
                  ? 'monitor'
                  : 'consult';
            const jaegerInterp =
              jaegerStatus === 'normal'
                ? `Kedua mata mampu membaca teks dekat hingga ukuran kecil (Ka ${rLabel}, Ki ${lLabel}) dengan verifikasi frasa. Tetap periksakan bila mata cepat lelah.`
                : jaegerStatus === 'monitor'
                  ? `Kemampuan baca dekat (Ka ${rLabel}, Ki ${lLabel}) sedikit berkurang pada huruf kecil. Pastikan jarak baca ~35 cm dan pencahayaan cukup.`
                  : `Kesulitan membaca teks dekat (Ka ${rLabel}, Ki ${lLabel}) bahkan pada huruf sedang/besar. Kondisi ini sering berkaitan dengan presbiopia atau gangguan refraksi dekat; periksakan ke dokter mata atau optometris.`;
            return (
              <ScreeningResultCard
                title="Tugas Baca Dekat (Eksploratif)"
                status={jaegerStatus}
                reliability={savedPpm !== null ? 'high' : 'medium'}
                reliabilityNote={
                  savedPpm !== null
                    ? 'Kalibrasi kartu tersimpan; verifikasi pemahaman frasa'
                    : 'Kalibrasi slider; bukan ukuran visus dekat tervalidasi'
                }
                metrics={[
                  {
                    label: 'Mata Kanan',
                    value: rLabel,
                    sublabel: jaegerRight !== null ? JAEGER_PASSAGES[jaegerRight]?.mEquivalent : 'Di atas J14',
                  },
                  {
                    label: 'Mata Kiri',
                    value: lLabel,
                    sublabel: jaegerLeft !== null ? JAEGER_PASSAGES[jaegerLeft]?.mEquivalent : 'Di atas J14',
                  },
                ]}
                interpretation={jaegerInterp}
                whenToSeeDoctor="Konsultasikan ke dokter mata jika membaca jarak dekat menyebabkan mata cepat lelah atau buram."
                shareableSummary={`Baca Dekat Jaeger (4-AFC): Ka ${rLabel} · Ki ${lLabel}`}
                saving={saving}
                saveError={saveError}
                onRetrySave={() => {
                  const id = (jaegerIdRef.current ??= createUuidV4());
                  void persistMeasurement(
                    'near_vision_jaeger',
                    'jaeger_response',
                    {
                      right_best_j: jaegerRight ?? 15,
                      left_best_j: jaegerLeft ?? 15,
                      pixels_per_mm: Number(pixelsPerMm.toFixed(2)),
                    },
                    'Baca Dekat Jaeger',
                    undefined,
                    'indicative',
                    id,
                  );
                }}
                onRetake={() => {
                  jaegerIdRef.current = null;
                  setJaegerEye(0);
                  setJaegerStepIdx(0);
                  setJaegerRight(null);
                  setJaegerLeft(null);
                  setJaegerDone(false);
                }}
                chatHandoff={{
                  instrumentTab: 'near_vision_jaeger',
                  instrumentLabel: 'Tes Baca Dekat Jaeger',
                  summary: `Ka ${rLabel} · Ki ${lLabel}`,
                  measurementId: jaegerIdRef.current ?? undefined,
                }}
              />
            );
          })()
        ) : (
          <FrostedGlassCard padding="p-6" className="space-y-4">
            <h2 className="text-lg font-bold text-navy-800">Tes Baca Dekat (Jaeger) · Verifikasi 4-AFC</h2>
            <p className="text-xs font-semibold text-sky-700">
              Mata {jaegerEye === 0 ? 'Kanan' : 'Kiri'} · Tingkat J{currentJaegerLevel} ({currentPassage.mEquivalent}) @ ~35 cm
            </p>
            {savedPpm === null ? (
              <div className="space-y-2">
                <p className="text-xs text-text-muted">
                  Tempelkan kartu ATM/KTP (85,6 mm) dan atur slider hingga lebar kotak cocok:
                </p>
                <div
                  className="mx-auto flex items-center justify-center rounded-xl border-2 border-sky-600 bg-sky-50 text-xs font-bold text-navy-800"
                  style={{
                    width: `${calibrationWidthPx}px`,
                    height: `${Math.round(calibrationWidthPx * (53.98 / 85.6))}px`,
                    maxWidth: '100%',
                  }}
                >
                  Kartu 85,6 × 54,0 mm
                </div>
                <input
                  type="range"
                  min={180}
                  max={480}
                  value={calibrationWidthPx}
                  onChange={(e) => setCalibrationWidthPx(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            ) : null}
            <div className="rounded-xl border border-sky-200 bg-white p-4">
              <p
                style={{ fontSize: `${jaegerFontSizePx(currentJaegerLevel, pixelsPerMm)}px` }}
                className="leading-relaxed text-navy-950"
              >
                {currentPassage.sentence}
              </p>
            </div>
            <p className="text-xs font-bold text-navy-800">
              Verifikasi: Frasa mana yang ada di kalimat di atas?
            </p>
            <div className="grid grid-cols-2 gap-2">
              {buildJaegerChoices(currentPassage, jaegerEye * 97 + currentJaegerLevel * 31).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleJaegerOption(opt)}
                  className="rounded-xl border border-sky-200 bg-white px-3 py-2.5 text-xs font-bold text-navy-800 hover:bg-sky-50"
                >
                  {opt}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => handleJaegerOption(null)}
              className="w-full text-xs font-semibold text-text-muted hover:text-navy-800"
            >
              Teks terlalu kecil / tidak terbaca
            </button>
          </FrostedGlassCard>
        )
      ) : null}

      {activeTab === 'duochrome' ? (
        duoDone ? (
          (() => {
            const rPref =
              duoRightTrials.length === 1 ? duoRightTrials[0] ?? 'equal' : rightDuoSum.preference;
            const lPref =
              duoLeftTrials.length === 1 ? duoLeftTrials[0] ?? 'equal' : leftDuoSum.preference;
            const bothEqual =
              rPref === 'equal' &&
              lPref === 'equal' &&
              rightDuoSum.consistent &&
              leftDuoSum.consistent;
            const duoStatus = bothEqual ? 'normal' : 'monitor';
            const prefLabel = (p: string) =>
              p === 'red' ? 'Merah' : p === 'green' ? 'Hijau' : 'Seimbang';
            const duoInterp = bothEqual
              ? 'Kedua mata menilai latar merah dan hijau sama jelas secara konsisten, menandakan keseimbangan fokus relatif seimbang pada jarak ini.'
              : `Terdapat kecenderungan warna (Ka: ${prefLabel(rPref)}, Ki: ${prefLabel(lPref)}). Merah lebih jelas lazim mengarah pada fokus kurang-koreksi miopia, sedangkan hijau lebih jelas dapat mengarah ke koreksi berlebih. Ini skrining optik non-diagnostik.`;
            return (
              <ScreeningResultCard
                title="Tugas Keseimbangan Duokrom (Merah–Hijau)"
                status={duoStatus}
                reliability={rightDuoSum.consistent && leftDuoSum.consistent ? 'high' : 'medium'}
                reliabilityNote={
                  rightDuoSum.consistent && leftDuoSum.consistent
                    ? 'Konsisten pada percobaan ulang dengan sisi ditukar'
                    : 'Kurang dari 2 percobaan per mata atau hasil bervariasi'
                }
                metrics={[
                  { label: 'Mata Kanan', value: prefLabel(rPref), sublabel: `${duoRightTrials.length}/3 percobaan` },
                  { label: 'Mata Kiri', value: prefLabel(lPref), sublabel: `${duoLeftTrials.length}/3 percobaan` },
                  {
                    label: 'Konsistensi',
                    value: rightDuoSum.consistent && leftDuoSum.consistent ? 'Konsisten' : 'Bervariasi',
                  },
                ]}
                interpretation={duoInterp}
                whenToSeeDoctor="Konsultasikan ke optometris/dokter mata bila satu warna terus tampak lebih tajam disertai mata cepat lelah atau sakit kepala saat membaca."
                shareableSummary={`Duokrom Merah–Hijau: Ka ${prefLabel(rPref)} · Ki ${prefLabel(lPref)}`}
                saving={saving}
                saveError={saveError}
                onRetrySave={() => {
                  const id = (duoIdRef.current ??= createUuidV4());
                  void persistMeasurement(
                    'duochrome_balance',
                    'duochrome_response',
                    {
                      right_preference: rPref,
                      left_preference: lPref,
                      right_consistent: rightDuoSum.consistent,
                      left_consistent: leftDuoSum.consistent,
                    },
                    'Duokrom',
                    {
                      reliability_grade:
                        rightDuoSum.consistent && leftDuoSum.consistent ? 'high' : 'medium',
                    },
                    'indicative',
                    id,
                  );
                }}
                onRetake={() => {
                  duoIdRef.current = null;
                  setDuoRightTrials([]);
                  setDuoLeftTrials([]);
                  setDuoDone(false);
                }}
                chatHandoff={{
                  instrumentTab: 'duochrome_balance',
                  instrumentLabel: 'Tes Duokrom (Merah–Hijau)',
                  summary: `Ka ${prefLabel(rPref)} · Ki ${prefLabel(lPref)}`,
                  measurementId: duoIdRef.current ?? undefined,
                }}
              />
            );
          })()
        ) : (
          <FrostedGlassCard padding="p-6" className="space-y-4">
            <h2 className="text-lg font-bold text-navy-800">Tes Duokrom (3 Trial Acak)</h2>
            <p className="text-xs text-text-muted">
              Catat sisi mana yang tampak lebih tegas hingga 3 kali per mata (posisi Merah/Hijau ditukar otomatis untuk cek konsistensi).
            </p>
            <div className="grid grid-cols-2 overflow-hidden rounded-2xl">
              {duoSwapped ? (
                <>
                  <div className="flex h-32 items-center justify-center bg-green-700 text-3xl font-extrabold text-black">
                    ◎ E
                  </div>
                  <div className="flex h-32 items-center justify-center bg-red-600 text-3xl font-extrabold text-black">
                    ◎ E
                  </div>
                </>
              ) : (
                <>
                  <div className="flex h-32 items-center justify-center bg-red-600 text-3xl font-extrabold text-black">
                    ◎ E
                  </div>
                  <div className="flex h-32 items-center justify-center bg-green-700 text-3xl font-extrabold text-black">
                    ◎ E
                  </div>
                </>
              )}
            </div>
            {(
              [
                ['Mata Kanan', duoRightTrials, setDuoRightTrials, rightDuoSum],
                ['Mata Kiri', duoLeftTrials, setDuoLeftTrials, leftDuoSum],
              ] as const
            ).map(([title, list, setter, sum]) => (
              <div key={title} className="space-y-1.5">
                <p className="text-xs font-bold text-navy-800">
                  {title} ({list.length}/3 · {sum.consistent ? 'Konsisten' : 'Catat ≥2x'})
                </p>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ['red', 'Merah Lebih Jelas'],
                      ['equal', 'Sama Jelas'],
                      ['green', 'Hijau Lebih Jelas'],
                    ] as const
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => {
                        setter((prev) => (prev.length >= 3 ? [val] : [...prev, val]));
                        setDuoSwapped((s) => !s);
                      }}
                      className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                        list[list.length - 1] === val
                          ? 'bg-navy-800 text-white'
                          : 'border border-sky-200 bg-white text-navy-800'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                const rPref =
                  duoRightTrials.length === 1 ? duoRightTrials[0] ?? 'equal' : rightDuoSum.preference;
                const lPref =
                  duoLeftTrials.length === 1 ? duoLeftTrials[0] ?? 'equal' : leftDuoSum.preference;
                const id = (duoIdRef.current ??= createUuidV4());
                setDuoDone(true);
                void persistMeasurement(
                  'duochrome_balance',
                  'duochrome_response',
                  {
                    right_preference: rPref,
                    left_preference: lPref,
                    right_consistent: rightDuoSum.consistent,
                    left_consistent: leftDuoSum.consistent,
                  },
                  'Duokrom',
                  {
                    reliability_grade:
                      rightDuoSum.consistent && leftDuoSum.consistent ? 'high' : 'medium',
                  },
                  'indicative',
                  id,
                );
              }}
              className="w-full rounded-xl bg-navy-800 px-4 py-3 text-sm font-bold text-white hover:bg-navy-700 disabled:opacity-50"
            >
              Simpan &amp; Lihat Hasil
            </button>
          </FrostedGlassCard>
        )
      ) : null}

      {activeTab === 'visual_field' ? (
        vfDone && vfRightSummary && vfLeftSummary ? (
          (() => {
            const totalMissed = vfRightSummary.missedCount + vfLeftSummary.missedCount;
            const totalFixLoss = vfRightSummary.fixationLosses + vfLeftSummary.fixationLosses;
            const fixLossRate = totalFixLoss / 4;
            const rel: 'low' | 'medium' | 'high' =
              vfRightSummary.reliabilityGrade === 'low' || vfLeftSummary.reliabilityGrade === 'low'
                ? 'low'
                : vfRightSummary.reliabilityGrade === 'medium' || vfLeftSummary.reliabilityGrade === 'medium'
                  ? 'medium'
                  : 'high';
            const vfStatus =
              totalMissed === 0 && fixLossRate <= 0.2
                ? 'normal'
                : totalMissed <= 2
                  ? 'monitor'
                  : 'consult';
            const vfInterp =
              vfStatus === 'normal'
                ? 'Seluruh stimulus di keempat kuadran terdeteksi baik pada kedua mata dengan fiksasi stabil. Tetap periksa mata rutin terutama bila memiliki faktor risiko glaukoma.'
                : vfStatus === 'monitor'
                  ? `Terdapat ${totalMissed} stimulus yang terlewat atau kehilangan fiksasi (${totalFixLoss}). Coba ulangi di ruangan redup sambil menjaga pandangan tetap lurus ke tanda + tengah.`
                  : `Terdapat ${totalMissed} stimulus terlewat (Ka ${vfRightSummary.missedCount}/${vfRightSummary.totalTrials}, Ki ${vfLeftSummary.missedCount}/${vfLeftSummary.totalTrials}). Temuan ini perlu dikonfirmasi dengan perimetri klinis oleh dokter spesialis mata.`;
            return (
              <ScreeningResultCard
                title="Tugas Deteksi Stimulus di Layar (Eksploratif)"
                status={vfStatus}
                reliability={rel}
                reliabilityNote={`FP Ka ${vfRightSummary.falsePositives}/Ki ${vfLeftSummary.falsePositives} · Fixation Loss Ka ${vfRightSummary.fixationLosses}/Ki ${vfLeftSummary.fixationLosses}`}
                metrics={[
                  {
                    label: 'Total Terlewat',
                    value: `${totalMissed}`,
                    sublabel: `dari ${vfRightSummary.totalTrials + vfLeftSummary.totalTrials} paparan`,
                  },
                  {
                    label: 'Terlewat Kanan',
                    value: `${vfRightSummary.missedCount}/${vfRightSummary.totalTrials}`,
                    sublabel: `RT ${vfRightSummary.medianRtMs ?? 0} ms`,
                  },
                  {
                    label: 'Terlewat Kiri',
                    value: `${vfLeftSummary.missedCount}/${vfLeftSummary.totalTrials}`,
                    sublabel: `RT ${vfLeftSummary.medianRtMs ?? 0} ms`,
                  },
                ]}
                chart={
                  <QuadrantHeatmapChart
                    title="Peta Persentase Terlihat Per Kuadran"
                    rightSeenRatio={vfRightSummary.seenRatioByQuadrant}
                    leftSeenRatio={vfLeftSummary.seenRatioByQuadrant}
                  />
                }
                interpretation={vfInterp}
                whenToSeeDoctor="Segera periksa dokter mata bila lapang pandang terasa menyempit atau memiliki riwayat glaukoma."
                shareableSummary={`Lapang Pandang 20-Trial: Ka terlewat ${vfRightSummary.missedCount}/${vfRightSummary.totalTrials}, Ki terlewat ${vfLeftSummary.missedCount}/${vfLeftSummary.totalTrials}.`}
                saving={saving}
                saveError={saveError}
                onRetrySave={() => {
                  const id = (vfIdRef.current ??= createUuidV4());
                  void persistMeasurement(
                    'visual_field_screening',
                    'visual_field_response',
                    {
                      right_missed: vfRightSummary.missedCount,
                      left_missed: vfLeftSummary.missedCount,
                      right_false_positives: vfRightSummary.falsePositives,
                      left_false_positives: vfLeftSummary.falsePositives,
                      right_fixation_losses: vfRightSummary.fixationLosses,
                      left_fixation_losses: vfLeftSummary.fixationLosses,
                    },
                    'Lapang Pandang',
                    { reliability_grade: rel },
                    rel === 'low' ? 'fair' : 'indicative',
                    id,
                  );
                }}
                onRetake={() => {
                  vfIdRef.current = null;
                  vfRightSummaryRef.current = null;
                  startVisualField(0);
                }}
                chatHandoff={{
                  instrumentTab: 'visual_field_screening',
                  instrumentLabel: 'Skrining Lapang Pandang (20 Trial)',
                  summary: `Total terlewat ${totalMissed} (Ka ${vfRightSummary.missedCount}/${vfRightSummary.totalTrials}, Ki ${vfLeftSummary.missedCount}/${vfLeftSummary.totalTrials})`,
                  measurementId: vfIdRef.current ?? undefined,
                }}
              />
            );
          })()
        ) : (
          <FrostedGlassCard padding="p-6" className="space-y-4">
            <h2 className="text-lg font-bold text-navy-800">
              Skrining Lapang Pandang Sentral (20 Trial · 4 Kuadran)
            </h2>
            <p className="text-xs text-text-muted">
              Fokus pada tanda + di tengah. Klik &quot;Kilat Terlihat!&quot; saat titik muncul di sudut, atau &quot;Tanda + Biru&quot; jika tanda + pusat berkedip biru.
            </p>
            <div className="relative h-60 rounded-2xl bg-slate-900">
              <span
                className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-3xl font-bold transition ${
                  vfFixFlash ? 'scale-125 text-cyan-300' : 'text-white'
                }`}
              >
                +
              </span>
              {vfCurrentItem?.kind === 'stimulus' && vfCurrentItem.quadrant ? (
                <span
                  className={`absolute h-4 w-4 rounded-full bg-amber-300 ${
                    vfCurrentItem.dimStimulus ? 'opacity-55' : 'opacity-100'
                  }`}
                  style={{
                    top: vfCurrentItem.quadrant.startsWith('upper')
                      ? vfCurrentItem.outerRing
                        ? '18px'
                        : '54px'
                      : undefined,
                    bottom: vfCurrentItem.quadrant.startsWith('lower')
                      ? vfCurrentItem.outerRing
                        ? '18px'
                        : '54px'
                      : undefined,
                    left: vfCurrentItem.quadrant.endsWith('left')
                      ? vfCurrentItem.outerRing
                        ? '22px'
                        : '64px'
                      : undefined,
                    right: vfCurrentItem.quadrant.endsWith('right')
                      ? vfCurrentItem.outerRing
                        ? '22px'
                        : '64px'
                      : undefined,
                  }}
                />
              ) : null}
            </div>
            {!vfRunning ? (
              <button
                type="button"
                onClick={() => startVisualField(vfEye)}
                className="w-full rounded-xl bg-navy-800 px-4 py-3 text-sm font-bold text-white hover:bg-navy-700"
              >
                {vfEye === 0
                  ? 'Mulai Mata Kanan (20 Trial)'
                  : `Lanjut Mata Kiri (Kanan terlewat ${vfRightSummary?.missedCount ?? 0})`}
              </button>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => tapVisualField(false)}
                  className="col-span-2 rounded-xl bg-amber-400 px-4 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-300"
                >
                  Kilat Terlihat! ({vfTrialIdx + 1}/20)
                </button>
                <button
                  type="button"
                  onClick={() => tapVisualField(true)}
                  className="rounded-xl border border-cyan-400 bg-cyan-50 px-3 py-3 text-xs font-bold text-cyan-900 hover:bg-cyan-100"
                >
                  Tanda + Biru
                </button>
              </div>
            )}
          </FrostedGlassCard>
        )
      ) : null}
    </main>
  );
}
