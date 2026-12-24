'use client';

import { ClinicalDetailPage } from '../clinical-detail/clinical-detail-page';

import { useState } from 'react';
import { ScreeningStageStepper } from '@/presentation/components/screening-flow-shell';
import { HEARING_METHODOLOGY, type HearingTab } from './hearing-screening-helpers';
import { DinActiveView } from './screening/din-active-view';
import { DinPrepareView } from './screening/din-prepare-view';
import { DinResultView } from './screening/din-result-view';
import { HearingHistoryCard } from './screening/hearing-history-card';
import { resolveHearingStage } from './screening/hearing-stage';
import { PureToneActiveView } from './screening/pure-tone-active-view';
import { PureTonePrepareView } from './screening/pure-tone-prepare-view';
import { PureToneResultView } from './screening/pure-tone-result-view';
import { TinnitusFormView } from './screening/tinnitus-form-view';
import { TinnitusResultView } from './screening/tinnitus-result-view';
import { useDinSession } from './screening/use-din-session';
import { useHearingAudio } from './screening/use-hearing-audio';
import { useHearingHistory } from './screening/use-hearing-history';
import { usePureToneSession } from './screening/use-pure-tone-session';
import { useTinnitusSession } from './screening/use-tinnitus-session';
import type { PlayToneFn } from './screening/hearing-types';

const METHODOLOGY = HEARING_METHODOLOGY;

const TABS = [
  ['pure_tone', 'Tes Nada'],
  ['din', 'Angka dalam Bising'],
  ['tinnitus', 'Telinga Berdenging'],
] as const;

export function HearingScreeningScreen() {
  const [activeTab, setActiveTab] = useState<HearingTab>('pure_tone');
  const audio = useHearingAudio();
  const historyState = useHearingHistory();
  const pure = usePureToneSession(audio, historyState.loadHistory);
  const din = useDinSession({
    audio,
    loadHistory: historyState.loadHistory,
    headphoneConfirmed: pure.headphoneConfirmed,
    quietRoomConfirmed: pure.quietRoomConfirmed,
  });
  const tinnitus = useTinnitusSession(historyState.loadHistory);

  const playTone: PlayToneFn = (hz, ear, amplitude, durationSec) => audio.engine.playTone(hz, ear, amplitude, durationSec);

  const currentStage = resolveHearingStage({
    activeTab,
    hwStarted: pure.hwStarted,
    hasHwSummary: Boolean(pure.hwSummary),
    dinStarted: din.dinStarted,
    hasDinSummary: Boolean(din.dinSummary),
    tinnitusDone: tinnitus.tinnitusDone,
    hasTinnitus: tinnitus.hasTinnitus,
    answeredCount: tinnitus.answeredCount,
  });

  return (
    <ClinicalDetailPage
      evidenceTopic="hearing"
      title="Tes Pendengaran & Telinga Berdenging"
      description="Pilih tes nada, tes angka dalam bising, atau kuesioner telinga berdenging (tinnitus)."
    >
      <ScreeningStageStepper current={currentStage} methodology={METHODOLOGY} includePractice={false} />

      <div className="grid grid-cols-3 gap-2">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              audio.engine.stopAllAudio();
              setActiveTab(id);
            }}
            aria-pressed={activeTab === id}
            className={`min-h-11 rounded-xl border px-2 py-2.5 text-xs font-bold transition-colors sm:px-3 ${
              activeTab === id
                ? 'border-navy-800 bg-navy-800 text-white shadow-xs'
                : 'border-sky-200 bg-white text-navy-800 hover:bg-sky-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'pure_tone' ? <PureToneTab pure={pure} audio={audio} playTone={playTone} /> : null}
      {activeTab === 'din' ? <DinTab din={din} audio={audio} /> : null}
      {activeTab === 'tinnitus' ? <TinnitusTab tinnitus={tinnitus} playTone={playTone} /> : null}

      <HearingHistoryCard {...historyState} />
    </ClinicalDetailPage>
  );
}

function PureToneTab({
  pure,
  audio,
  playTone,
}: {
  pure: ReturnType<typeof usePureToneSession>;
  audio: ReturnType<typeof useHearingAudio>;
  playTone: PlayToneFn;
}) {
  if (!pure.hwStarted) {
    return (
      <PureTonePrepareView
        playingTone={audio.playingTone}
        playTone={playTone}
        stereoCheck={pure.stereoCheck}
        setStereoCheck={pure.setStereoCheck}
        headphoneConfirmed={pure.headphoneConfirmed}
        setHeadphoneConfirmed={pure.setHeadphoneConfirmed}
        quietRoomConfirmed={pure.quietRoomConfirmed}
        setQuietRoomConfirmed={pure.setQuietRoomConfirmed}
        startHwTest={pure.startHwTest}
      />
    );
  }
  if (pure.hwSummary == null) {
    return (
      <PureToneActiveView
        hwView={pure.hwView}
        playingTone={audio.playingTone}
        playCurrentHwPrompt={pure.playCurrentHwPrompt}
        recordHwResponse={pure.recordHwResponse}
      />
    );
  }
  return (
    <PureToneResultView
      hwSummary={pure.hwSummary}
      stereoCheck={pure.stereoCheck}
      effectiveHwReliability={pure.effectiveHwReliability}
      hwSaving={pure.hwSaving}
      hwSaveError={pure.hwSaveError}
      saveHwResult={pure.saveHwResult}
      startHwTest={pure.startHwTest}
      measurementId={pure.measurementId}
    />
  );
}

function DinTab({ din, audio }: { din: ReturnType<typeof useDinSession>; audio: ReturnType<typeof useHearingAudio> }) {
  if (!din.dinStarted) return <DinPrepareView startDinTest={din.startDinTest} />;
  if (din.dinSummary == null) {
    return (
      <DinActiveView
        dinView={din.dinView}
        dinPlaying={audio.dinPlaying}
        dinInput={din.dinInput}
        setDinInput={din.setDinInput}
        playDinStimulus={din.playDinStimulus}
        submitDinAnswer={din.submitDinAnswer}
      />
    );
  }
  return (
    <DinResultView
      dinSummary={din.dinSummary}
      dinSaving={din.dinSaving}
      dinSaveError={din.dinSaveError}
      saveDinResult={din.saveDinResult}
      startDinTest={din.startDinTest}
      measurementId={din.measurementId}
    />
  );
}

function TinnitusTab({ tinnitus, playTone }: { tinnitus: ReturnType<typeof useTinnitusSession>; playTone: PlayToneFn }) {
  if (tinnitus.tinnitusDone) {
    return (
      <TinnitusResultView
        hasTinnitus={tinnitus.hasTinnitus}
        thiEval={tinnitus.thiEval}
        tinnitusEar={tinnitus.tinnitusEar}
        tinnitusPitchHz={tinnitus.tinnitusPitchHz}
        tinnitusSaving={tinnitus.tinnitusSaving}
        tinnitusSaveError={tinnitus.tinnitusSaveError}
        saveTinnitus={tinnitus.saveTinnitus}
        retakeTinnitus={tinnitus.retakeTinnitus}
        measurementId={tinnitus.measurementId}
      />
    );
  }
  return (
    <TinnitusFormView
      hasTinnitus={tinnitus.hasTinnitus}
      setHasTinnitus={tinnitus.setHasTinnitus}
      tinnitusPitchHz={tinnitus.tinnitusPitchHz}
      setTinnitusPitchHz={tinnitus.setTinnitusPitchHz}
      tinnitusEar={tinnitus.tinnitusEar}
      setTinnitusEar={tinnitus.setTinnitusEar}
      playTone={playTone}
      thiPage={tinnitus.thiPage}
      setThiPage={tinnitus.setThiPage}
      thiAnswers={tinnitus.thiAnswers}
      setThiAnswers={tinnitus.setThiAnswers}
      answeredCount={tinnitus.answeredCount}
      thiEval={tinnitus.thiEval}
      tinnitusSaving={tinnitus.tinnitusSaving}
      tinnitusStatus={tinnitus.tinnitusStatus}
      saveTinnitus={tinnitus.saveTinnitus}
    />
  );
}
