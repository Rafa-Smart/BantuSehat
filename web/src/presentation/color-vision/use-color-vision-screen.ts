'use client';

import { plateSvgMarkup } from '@/domain/early-detection/plate-svg';
import { svgToJpegDataUrl } from '@/presentation/early-detection/svg-thumbnail';
import { useEffect, useRef, useState } from 'react';
import { buildColorVisionAnswerSheet } from '@/domain/early-detection/color-vision-answer-sheet';
import {
  createUuidV4,
  deleteMeasurementRecord,
  listMeasurementRecords,
  saveMeasurementRecord,
  type MeasurementRecordDto,
} from '@/composition/measurements';
import {
  buildColorDigitChoices,
  buildExtendedColorSession,
  scoreColorSession,
  type ColorPlate,
  type ColorScreeningScore,
} from '@/domain/services/color-plate-generator';
import type { IndicativeStatus, ScreeningStage } from '@/presentation/components/screening-flow-shell';

function createSeed(): number {
  return Date.now() % 1000000;
}

export function useColorVisionScreen() {
  const [plates, setPlates] = useState<ColorPlate[]>([]);
  const [answers, setAnswers] = useState<Array<number | null>>([]);
  const [seed, setSeed] = useState(0);
  const [started, setStarted] = useState(false);
  const [score, setScore] = useState<ColorScreeningScore | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [history, setHistory] = useState<MeasurementRecordDto[]>([]);
  const [measurementId, setMeasurementId] = useState<string>();
  const measurementIdRef = useRef<string | null>(null);

  const loadHistory = async () => {
    try {
      const rows = await listMeasurementRecords('color_vision', 15);
      setHistory(rows);
    } catch { /* Ignore unauthenticated */ }
  };

  useEffect(() => {
    let cancelled = false;
    listMeasurementRecords('color_vision', 15).then((rows) => { if (!cancelled) setHistory(rows); }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const start = () => {
    const nextSeed = createSeed();
    measurementIdRef.current = null;
    setMeasurementId(undefined);
    setSeed(nextSeed); setPlates(buildExtendedColorSession(nextSeed));
    setAnswers([]); setScore(null); setSaveError(null); setStarted(true);
  };

  const persistScore = async (s: ColorScreeningScore, usedSeed: number, finalAnswers: readonly (number | null)[] = answers) => {
    setSaving(true); setSaveError(null);
    const id = (measurementIdRef.current ??= createUuidV4());
    setMeasurementId(id);
    try {
      const images = await Promise.all(plates.map((p) => svgToJpegDataUrl(plateSvgMarkup(p))));
      await saveMeasurementRecord({
        id, instrument_id: 'color_vision', source_type: 'color_plate_response',
        measured_at: new Date().toISOString(), protocol_version: 'color-plates-12-2.0',
        algorithm_version: 'color-multiaxis-2.0', quality_status: 'indicative',
        result: { plates_total: s.platesTotal, plates_correct: s.platesCorrect, control_passed: s.controlPassed, test_total: s.testTotal, test_correct: s.testCorrect, protan_correct: s.protanCorrect, protan_total: s.protanTotal, deutan_correct: s.deutanCorrect, deutan_total: s.deutanTotal, tritan_correct: s.tritanCorrect, tritan_total: s.tritanTotal, screen_outcome: s.outcome, answer_sheet: buildColorVisionAnswerSheet(plates, finalAnswers, images) },
        metadata: { platform: 'web', seed: usedSeed, plate_type: 'procedural_multiaxis_12', reliability_grade: s.controlPassed ? 'medium' : 'low' },
      });
      await loadHistory();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan hasil.');
    } finally { setSaving(false); }
  };

  const answer = async (digit: number | null) => {
    const nextAnswers = [...answers, digit];
    setAnswers(nextAnswers);
    if (nextAnswers.length < plates.length) return;
    const computed = scoreColorSession(plates, nextAnswers);
    setScore(computed);
    await persistScore(computed, seed, nextAnswers);
  };

  const stage: ScreeningStage = !started ? 'prepare' : score ? 'result' : 'active';
  const activePlate = plates[answers.length];
  const choices = activePlate ? buildColorDigitChoices(activePlate.digit, seed + answers.length * 19) : [];

  const missedAxes = score ? [
    score.protanCorrect < score.protanTotal ? `Merah/Protan (${score.protanCorrect}/${score.protanTotal})` : null,
    score.deutanCorrect < score.deutanTotal ? `Hijau/Deutan (${score.deutanCorrect}/${score.deutanTotal})` : null,
    score.tritanCorrect < score.tritanTotal ? `Biru-Kuning/Tritan (${score.tritanCorrect}/${score.tritanTotal})` : null,
  ].filter(Boolean) as string[] : [];

  const dynamicStatus: IndicativeStatus | undefined = !score ? undefined : !score.controlPassed ? 'monitor' : score.outcome === 'no_indication' ? 'normal' : 'consult';
  const dynamicInterpretation = !score ? undefined : !score.controlPassed
    ? 'Hasil sudah tersimpan, tetapi gambar kontrol belum terbaca dengan benar sehingga keandalannya rendah. Untuk hasil yang lebih tepat, naikkan kecerahan layar, matikan filter cahaya biru (night shift), lalu ulangi.'
    : score.outcome === 'no_indication'
      ? `Semua kelompok warna (${score.testCorrect}/${score.testTotal} gambar) terbaca dengan benar (Protan ${score.protanCorrect}/${score.protanTotal}, Deutan ${score.deutanCorrect}/${score.deutanTotal}, Tritan ${score.tritanCorrect}/${score.tritanTotal}). Bila perlu hasil resmi, tetap lakukan tes buta warna dengan buku Ishihara/D-15 di dokter mata.`
      : `Ada jawaban yang keliru pada kelompok warna: ${missedAxes.join(', ')}. Hasil dari layar ini perkiraan awal, bukan diagnosis, dan dipengaruhi pengaturan warna layar. Lakukan tes buta warna resmi (Ishihara atau Farnsworth D-15) di dokter mata.`;

  return { plates, answers, seed, started, score, saving, saveError, history, stage, activePlate, choices, start, answer, persistScore, loadHistory, missedAxes, dynamicStatus, dynamicInterpretation, measurementId, setSaveError };
}
