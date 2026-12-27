'use client';

import { useRef, useState } from 'react';
import { createUuidV4, saveMeasurementRecord } from '@/composition/measurements';
import {
  HEARING_FREQUENCIES_HZ,
  HughsonWestlakeEngine,
  type HughsonWestlakeSummary,
} from '@/domain/services/hearing-screening';
import { hearingToneAmplitude } from '@/domain/services/hearing-calibration';
import { compareRetest, type HearingConsistency } from '@/domain/services/hearing-interpretation';
import type { ReliabilityGrade } from '@/presentation/components/screening-flow-shell';
import type { StereoCheckState } from '../hearing-screening-helpers';
import { buildHearingRecord } from './hearing-record';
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
  // Jawaban baru boleh dipilih setelah nada percobaan ini diputar.
  const [promptPlayed, setPromptPlayed] = useState(false);
  const hwEngineRef = useRef<HughsonWestlakeEngine>(new HughsonWestlakeEngine(HEARING_FREQUENCIES_HZ, 42));
  // Pengulangan 1000 Hz di akhir tes: dipakai untuk memeriksa apakah jawaban Anda konsisten.
  const retestEngineRef = useRef<HughsonWestlakeEngine | null>(null);
  const mainSummaryRef = useRef<HughsonWestlakeSummary | null>(null);
  const [consistency, setConsistency] = useState<HearingConsistency | null>(null);
  const [hwView, setHwView] = useState<HwView>({
    ear: 'right',
    frequencyHz: 250,
    levelIndex: 4,
    relativeDb: -12,
    freqIndex: 0,
    progressFraction: 0.02,
    retest: false,
  });
  const [hwSummary, setHwSummary] = useState<HughsonWestlakeSummary | null>(null);
  const [hwSaving, setHwSaving] = useState(false);
  const [hwSaveError, setHwSaveError] = useState<string | null>(null);

  const effectiveHwReliability = (rawGrade: string): ReliabilityGrade => {
    const base: ReliabilityGrade =
      rawGrade === 'high' ? 'high' : rawGrade === 'low' ? 'low' : 'medium';
    return base;
  };

  const syncHwView = (hw: HughsonWestlakeEngine, retest = false) => {
    setPromptPlayed(false);
    const p = hw.currentPrompt;
    setHwView({
      ear: p.ear,
      frequencyHz: p.frequencyHz,
      levelIndex: p.levelIndex,
      relativeDb: p.relativeDb,
      freqIndex: hw.freqIndex,
      progressFraction: hw.progressFraction,
      retest,
    });
  };

  const startHwTest = () => {
    engine.stopAllAudio();
    const hw = new HughsonWestlakeEngine(HEARING_FREQUENCIES_HZ, Date.now() % 10000);
    hwEngineRef.current = hw;
    hwIdRef.current = null;
    retestEngineRef.current = null;
    mainSummaryRef.current = null;
    setConsistency(null);
    setMeasurementId(undefined);
    syncHwView(hw);
    setHwStarted(true);
    setHwSummary(null);
    setHwSaveError(null);
  };

  const playCurrentHwPrompt = () => {
    setPromptPlayed(true);
    const prompt = (retestEngineRef.current ?? hwEngineRef.current).currentPrompt;
    if (prompt.isCatchTrial) {
      engine.restartToneReset(750);
      return;
    }
    engine.playTone(prompt.frequencyHz, prompt.ear, hearingToneAmplitude(prompt.frequencyHz, prompt.relativeDb), 0.8);
  };

  const saveHwResult = async (summary: HughsonWestlakeSummary, check: HearingConsistency | null = consistency) => {
    const id = (hwIdRef.current ??= createUuidV4());
    setMeasurementId(id);
    const rel = effectiveHwReliability(summary.reliabilityGrade);
    setHwSaving(true);
    setHwSaveError(null);
    try {
      await saveMeasurementRecord(
        buildHearingRecord({ id, summary, check, reliability: rel, headphoneConfirmed, quietRoomConfirmed, stereoCheck, responses: hwEngineRef.current.responses }),
      );
      await loadHistory();
    } catch (error) {
      setHwSaveError(error instanceof Error ? error.message : 'Gagal menyimpan hasil.');
    } finally {
      setHwSaving(false);
    }
  };

  const finishRetest = async (retest: HughsonWestlakeEngine) => {
    const main = mainSummaryRef.current;
    if (!main) return;
    const rs = retest.summarize();
    const check = compareRetest(main, {
      rightRelDb: rs.rightThresholdRelDb[1000] ?? null,
      leftRelDb: rs.leftThresholdRelDb[1000] ?? null,
    });
    setConsistency(check);
    setHwSummary(main);
    await saveHwResult(main, check);
  };

  const recordHwResponse = async (heard: boolean) => {
    const retest = retestEngineRef.current;
    if (retest) {
      retest.recordResponse(heard);
      if (retest.isFinished) await finishRetest(retest);
      else syncHwView(retest, true);
      return;
    }
    const hw = hwEngineRef.current;
    hw.recordResponse(heard);
    if (!hw.isFinished) {
      syncHwView(hw);
      return;
    }
    mainSummaryRef.current = hw.summarize();
    const next = new HughsonWestlakeEngine([1000], Date.now() % 9973);
    retestEngineRef.current = next;
    syncHwView(next, true);
  };

  return {
    headphoneConfirmed,
    setHeadphoneConfirmed,
    quietRoomConfirmed,
    setQuietRoomConfirmed,
    stereoCheck,
    setStereoCheck,
    hwStarted,
    promptPlayed,
    hwView,
    hwSummary,
    hwSaving,
    hwSaveError,
    measurementId,
    consistency,
    effectiveHwReliability,
    startHwTest,
    playCurrentHwPrompt,
    saveHwResult,
    recordHwResponse,
  };
}
