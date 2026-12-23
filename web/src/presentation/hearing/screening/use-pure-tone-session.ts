'use client';

import { useRef, useState } from 'react';
import { createUuidV4, saveMeasurementRecord } from '@/composition/measurements';
import {
  HEARING_FREQUENCIES_HZ,
  HughsonWestlakeEngine,
  type HughsonWestlakeSummary,
} from '@/domain/services/hearing-screening';
import type { ReliabilityGrade } from '@/presentation/components/screening-flow-shell';
import type { StereoCheckState } from '../hearing-screening-helpers';
import type { HearingAudio } from './use-hearing-audio';
import type { HwView } from './hearing-types';

export function usePureToneSession(audio: HearingAudio, loadHistory: () => Promise<void>) {
  const { engine } = audio;
  const hwIdRef = useRef<string | null>(null);
  const [measurementId, setMeasurementId] = useState<string>();
  const [headphoneConfirmed, setHeadphoneConfirmed] = useState(false);
  const [quietRoomConfirmed, setQuietRoomConfirmed] = useState(false);
  const [stereoCheck, setStereoCheck] = useState<StereoCheckState>('unchecked');
  const [hwStarted, setHwStarted] = useState(false);
  const hwEngineRef = useRef<HughsonWestlakeEngine>(new HughsonWestlakeEngine(HEARING_FREQUENCIES_HZ, 42));
  const [hwView, setHwView] = useState<HwView>({
    ear: 'right',
    frequencyHz: 250,
    levelIndex: 4,
    relativeDb: -12,
    freqIndex: 0,
    progressFraction: 0.02,
  });
  const [hwSummary, setHwSummary] = useState<HughsonWestlakeSummary | null>(null);
  const [hwSaving, setHwSaving] = useState(false);
  const [hwSaveError, setHwSaveError] = useState<string | null>(null);

  const effectiveHwReliability = (rawGrade: string): ReliabilityGrade => {
    const base: ReliabilityGrade =
      rawGrade === 'high' ? 'high' : rawGrade === 'low' ? 'low' : 'medium';
    if (stereoCheck !== 'right_ok' && base === 'high') {
      return 'medium';
    }
    return base;
  };

  const syncHwView = (hw: HughsonWestlakeEngine) => {
    const p = hw.currentPrompt;
    setHwView({
      ear: p.ear,
      frequencyHz: p.frequencyHz,
      levelIndex: p.levelIndex,
      relativeDb: p.relativeDb,
      freqIndex: hw.freqIndex,
      progressFraction: hw.progressFraction,
    });
  };

  const startHwTest = () => {
    engine.stopAllAudio();
    const hw = new HughsonWestlakeEngine(HEARING_FREQUENCIES_HZ, Date.now() % 10000);
    hwEngineRef.current = hw;
    hwIdRef.current = null;
    setMeasurementId(undefined);
    syncHwView(hw);
    setHwStarted(true);
    setHwSummary(null);
    setHwSaveError(null);
  };

  const playCurrentHwPrompt = () => {
    const prompt = hwEngineRef.current.currentPrompt;
    if (prompt.isCatchTrial) {
      engine.restartToneReset(750);
      return;
    }
    engine.playTone(prompt.frequencyHz, prompt.ear, prompt.amplitude, 0.8);
  };

  const saveHwResult = async (summary: HughsonWestlakeSummary) => {
    const id = (hwIdRef.current ??= createUuidV4());
    setMeasurementId(id);
    const rel = effectiveHwReliability(summary.reliabilityGrade);
    setHwSaving(true);
    setHwSaveError(null);
    try {
      await saveMeasurementRecord({
        id,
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
          reliability_grade: rel,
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

  return {
    headphoneConfirmed,
    setHeadphoneConfirmed,
    quietRoomConfirmed,
    setQuietRoomConfirmed,
    stereoCheck,
    setStereoCheck,
    hwStarted,
    hwView,
    hwSummary,
    hwSaving,
    hwSaveError,
    measurementId,
    effectiveHwReliability,
    startHwTest,
    playCurrentHwPrompt,
    saveHwResult,
    recordHwResponse,
  };
}
