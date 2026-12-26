'use client';

import { ClinicalDetailPage } from '../clinical-detail/clinical-detail-page';
import { ScreeningStageStepper } from '@/presentation/components/screening-flow-shell';
import { TestGuideCard } from '@/presentation/components/test-guide-card';
import { HEARING_METHODOLOGY } from './hearing-screening-helpers';
import { HearingHistoryCard } from './screening/hearing-history-card';
import { resolveHearingStage } from './screening/hearing-stage';
import { PureToneActiveView } from './screening/pure-tone-active-view';
import { PureTonePrepareView } from './screening/pure-tone-prepare-view';
import { PureToneResultView } from './screening/pure-tone-result-view';
import { useHearingAudio } from './screening/use-hearing-audio';
import { useHearingHistory } from './screening/use-hearing-history';
import { usePureToneSession } from './screening/use-pure-tone-session';
import type { PlayToneFn } from './screening/hearing-types';

export function HearingScreeningScreen() {
  const audio = useHearingAudio();
  const historyState = useHearingHistory();
  const pure = usePureToneSession(audio, historyState.loadHistory);
  const playTone: PlayToneFn = (hz, ear, amplitude, durationSec) => audio.engine.playTone(hz, ear, amplitude, durationSec);
  const stage = resolveHearingStage({ hwStarted: pure.hwStarted, hasHwSummary: Boolean(pure.hwSummary) });

  return (
    <ClinicalDetailPage
      evidenceTopic="hearing"
      title="Tes Nada Pendengaran"
      description="Dengarkan bunyi dari pelan sampai keras di telinga kanan dan kiri. Hasilnya perkiraan awal, bukan pengganti tes di dokter THT."
    >
      <ScreeningStageStepper current={stage} methodology={HEARING_METHODOLOGY} includePractice={false} />
      <TestGuideCard id="pure_tone" compact={pure.hwStarted} defaultOpen={!pure.hwStarted} />
      {!pure.hwStarted ? (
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
      ) : pure.hwSummary == null ? (
        <PureToneActiveView
          hwView={pure.hwView}
          playingTone={audio.playingTone}
          playCurrentHwPrompt={pure.playCurrentHwPrompt}
          recordHwResponse={pure.recordHwResponse}
        />
      ) : (
        <PureToneResultView
          hwSummary={pure.hwSummary}
          consistency={pure.consistency}
          stereoCheck={pure.stereoCheck}
          effectiveHwReliability={pure.effectiveHwReliability}
          hwSaving={pure.hwSaving}
          hwSaveError={pure.hwSaveError}
          saveHwResult={pure.saveHwResult}
          startHwTest={pure.startHwTest}
          measurementId={pure.measurementId}
        />
      )}
      <HearingHistoryCard {...historyState} />
    </ClinicalDetailPage>
  );
}
