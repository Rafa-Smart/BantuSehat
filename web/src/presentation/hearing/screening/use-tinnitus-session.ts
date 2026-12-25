'use client';

import { useRef, useState } from 'react';
import { createUuidV4, saveMeasurementRecord } from '@/composition/measurements';
import { evaluateThi25 } from '@/domain/services/thi-questionnaire';
import type { TinnitusEar } from './hearing-types';

export function useTinnitusSession(loadHistory: () => Promise<void>) {
  const tinnitusIdRef = useRef<string | null>(null);
  const [measurementId, setMeasurementId] = useState<string>();
  const [hasTinnitus, setHasTinnitus] = useState(false);
  const [tinnitusPitchHz, setTinnitusPitchHz] = useState<number>(4000);
  const [tinnitusEar, setTinnitusEar] = useState<TinnitusEar>('both');
  const [thiPage, setThiPage] = useState(0);
  const [thiAnswers, setThiAnswers] = useState<Record<number, number>>({});
  const [tinnitusDone, setTinnitusDone] = useState(false);
  const [tinnitusSaving, setTinnitusSaving] = useState(false);
  const [tinnitusSaveError, setTinnitusSaveError] = useState<string | null>(null);
  const [tinnitusStatus, setTinnitusStatus] = useState<string | null>(null);

  const thiEval = evaluateThi25(thiAnswers);
  const answeredCount = Object.keys(thiAnswers).length;

  const saveTinnitus = async () => {
    if (hasTinnitus && answeredCount < 25) return;
    const id = (tinnitusIdRef.current ??= createUuidV4());
    setMeasurementId(id);
    setTinnitusSaving(true);
    setTinnitusSaveError(null);
    setTinnitusStatus(null);
    setTinnitusDone(true);
    try {
      await saveMeasurementRecord({
        id,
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
          answered_items: answeredCount,
          reliability_grade: 'high',
        },
      });
      setTinnitusStatus('Hasil tes telinga berdenging tersimpan.');
      await loadHistory();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan hasil tes telinga berdenging.';
      setTinnitusSaveError(msg);
      setTinnitusStatus(msg);
    } finally {
      setTinnitusSaving(false);
    }
  };

  const retakeTinnitus = () => {
    tinnitusIdRef.current = null;
    setMeasurementId(undefined);
    setTinnitusDone(false);
    setTinnitusSaveError(null);
    setTinnitusStatus(null);
    setThiPage(0);
    setThiAnswers({});
  };

  return {
    hasTinnitus,
    setHasTinnitus,
    tinnitusPitchHz,
    setTinnitusPitchHz,
    tinnitusEar,
    setTinnitusEar,
    thiPage,
    setThiPage,
    thiAnswers,
    setThiAnswers,
    tinnitusDone,
    tinnitusSaving,
    tinnitusSaveError,
    tinnitusStatus,
    measurementId,
    thiEval,
    answeredCount,
    saveTinnitus,
    retakeTinnitus,
  };
}
