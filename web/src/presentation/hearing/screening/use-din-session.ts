'use client';

import { useRef, useState } from 'react';
import { createUuidV4, saveMeasurementRecord } from '@/composition/measurements';
import { DigitsInNoiseSession, type DinSummary } from '@/domain/services/digits-in-noise';
import type { HearingAudio } from './use-hearing-audio';
import type { DinView } from './hearing-types';

interface DinOptions {
  audio: HearingAudio;
  loadHistory: () => Promise<void>;
  headphoneConfirmed: boolean;
  quietRoomConfirmed: boolean;
}

export function useDinSession({ audio, loadHistory, headphoneConfirmed, quietRoomConfirmed }: DinOptions) {
  const { engine, setDinPlaying } = audio;
  const dinIdRef = useRef<string | null>(null);
  const [measurementId, setMeasurementId] = useState<string>();
  const [dinStarted, setDinStarted] = useState(false);
  const dinSessionRef = useRef<DigitsInNoiseSession>(new DigitsInNoiseSession(101));
  const [dinView, setDinView] = useState<DinView>({ trialIndex: 0, snrDb: 2 });
  const [dinSummary, setDinSummary] = useState<DinSummary | null>(null);
  const [dinInput, setDinInput] = useState('');
  const [dinSaving, setDinSaving] = useState(false);
  const [dinSaveError, setDinSaveError] = useState<string | null>(null);

  const startDinTest = () => {
    engine.stopAllAudio();
    const session = new DigitsInNoiseSession(Date.now() % 10000);
    dinSessionRef.current = session;
    dinIdRef.current = null;
    setMeasurementId(undefined);
    setDinView({ trialIndex: session.currentTrialIndex, snrDb: session.currentSnrDb });
    setDinStarted(true);
    setDinSummary(null);
    setDinInput('');
    setDinSaveError(null);
  };

  const playDinStimulus = () => {
    const session = dinSessionRef.current;
    engine.playSpeechShapedPinkNoise(session.currentNoiseAmplitude, 3.0);
    setDinPlaying(true);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const utter = new SpeechSynthesisUtterance(session.spokenPhraseForCurrent());
        utter.lang = 'id-ID';
        utter.rate = 0.9;
        utter.onend = () => setDinPlaying(false);
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utter);
        engine.scheduleDinReset(3100);
        return;
      } catch {
        // fallback below
      }
    }
    engine.scheduleDinReset(2000);
  };

  const saveDinResult = async (summary: DinSummary) => {
    const id = (dinIdRef.current ??= createUuidV4());
    setMeasurementId(id);
    setDinSaving(true);
    setDinSaveError(null);
    try {
      await saveMeasurementRecord({
        id,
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
          reliability_grade: 'medium',
        },
      });
      await loadHistory();
    } catch (error) {
      setDinSaveError(error instanceof Error ? error.message : 'Gagal menyimpan hasil tes angka.');
    } finally {
      setDinSaving(false);
    }
  };

  const submitDinAnswer = async () => {
    if (dinInput.length < 3) return;
    engine.stopAllAudio();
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

  return {
    dinStarted,
    dinView,
    dinSummary,
    dinInput,
    setDinInput,
    dinSaving,
    dinSaveError,
    measurementId,
    startDinTest,
    playDinStimulus,
    saveDinResult,
    submitDinAnswer,
  };
}
