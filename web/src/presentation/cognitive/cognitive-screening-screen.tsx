'use client';

import { ClinicalDetailPage } from '../clinical-detail/clinical-detail-page';

import { computeMedianMs } from '@/domain/services/cognitive-screening';
import {
  ScreeningResultCard,
  ScreeningStageStepper,
  type ScreeningStage,
} from '@/presentation/components/screening-flow-shell';
import { COGNITIVE_METHODOLOGY, type CognitiveTaskType } from './cognitive-screening-helpers';
import { ClockDrawingTaskView } from './screening/clock-drawing-task-view';
import { CognitiveHistoryCard } from './screening/cognitive-history-card';
import { CognitiveIntroCard } from './screening/cognitive-intro-card';
import { CognitiveTaskPicker } from './screening/cognitive-task-picker';
import { DigitSpanTaskView } from './screening/digit-span-task-view';
import { PvtTaskView } from './screening/pvt-task-view';
import { RecallTaskView } from './screening/recall-task-view';
import { SdmtTaskView } from './screening/sdmt-task-view';
import { StroopTaskView } from './screening/stroop-task-view';
import { TrailMakingTaskView } from './screening/trail-making-task-view';
import { useClockDrawingTask } from './screening/use-clock-drawing-task';
import { useCognitiveMountEffect, useCognitiveSession } from './screening/use-cognitive-session';
import { useDigitSpanTask } from './screening/use-digit-span-task';
import { usePvtTask } from './screening/use-pvt-task';
import { useRecallTask } from './screening/use-recall-task';
import { useSdmtTask } from './screening/use-sdmt-task';
import { useStroopTask } from './screening/use-stroop-task';
import { useTrailMakingTask } from './screening/use-trail-making-task';

export { computeMedianMs };

const METHODOLOGY = COGNITIVE_METHODOLOGY;

export function CognitiveScreeningScreen() {
  // Urutan hook sama dengan layar lama: sesi, PVT, memori, TMT, Stroop, digit, SDMT, jam, lalu efek mount.
  const session = useCognitiveSession();
  const { selectedTask, ageConfirmed, resultView, measurementId } = session;
  const taskDeps = {
    stopAllTasks: () => stopAllTasks(),
    setResultView: session.setResultView,
    saveCognitiveResult: session.saveCognitiveResult,
  };
  const pvt = usePvtTask(taskDeps);
  const recall = useRecallTask(taskDeps);
  const tmt = useTrailMakingTask(taskDeps);
  const stroop = useStroopTask(taskDeps);
  const digit = useDigitSpanTask(taskDeps);
  const sdmt = useSdmtTask(taskDeps);
  const clock = useClockDrawingTask({
    saveCognitiveResult: session.saveCognitiveResult,
    setSaveError: session.setSaveError,
  });
  useCognitiveMountEffect(session.setHistory, pvt.pvtTimerRef, digit.digitTimerRef, sdmt.sdmtTimerRef);

  const stopAllTasks = () => {
    if (pvt.pvtTimerRef.current) clearTimeout(pvt.pvtTimerRef.current);
    if (digit.digitTimerRef.current) clearInterval(digit.digitTimerRef.current);
    if (sdmt.sdmtTimerRef.current) clearInterval(sdmt.sdmtTimerRef.current);
    pvt.setPvtActive(false);
    recall.setRecallStep(0);
    tmt.setTmtActive(false);
    stroop.setStroopActive(false);
    digit.setDigitActive(false);
    sdmt.setSdmtActive(false);
  };

  const resetForRetake = () => {
    stopAllTasks();
    session.clearSavedResult();
    session.setResultView(null);
    session.setSaveError(null);
    recall.setPickedWords([]);
    recall.setFreeRecallInput('');
    if (selectedTask === 'clock_drawing') {
      clock.clearClockDrawing();
    }
  };

  const selectTask = (id: CognitiveTaskType) => {
    stopAllTasks();
    session.setSelectedTask(id);
    session.setResultView(null);
  };

  const currentStage: ScreeningStage = resultView
    ? 'result'
    : pvt.pvtPractice || tmt.tmtPractice || stroop.stroopPractice || sdmt.sdmtPractice
      ? 'practice'
      : pvt.pvtActive || recall.recallStep > 0 || tmt.tmtActive || stroop.stroopActive || digit.digitActive || sdmt.sdmtActive
        ? 'active'
        : 'prepare';

  return (
    <ClinicalDetailPage
      evidenceTopic="cognitive"
      title="Tes Daya Ingat & Berpikir"
      description="Pilih tes untuk melihat kemampuan perhatian, ingatan, dan cara berpikir Anda."
    >
      <ScreeningStageStepper current={currentStage} methodology={METHODOLOGY} includePractice />

      <CognitiveIntroCard
        ageConfirmed={ageConfirmed}
        setAgeConfirmed={session.setAgeConfirmed}
        ageBracket={session.ageBracket}
        setAgeBracket={session.setAgeBracket}
        educationLevel={session.educationLevel}
        setEducationLevel={session.setEducationLevel}
      />

      <CognitiveTaskPicker selectedTask={selectedTask} onSelect={selectTask} />

      {selectedTask === 'reaction' ? <PvtTaskView ageConfirmed={ageConfirmed} task={pvt} /> : null}

      {selectedTask === 'recall' ? <RecallTaskView ageConfirmed={ageConfirmed} task={recall} /> : null}

      {selectedTask === 'trail' || selectedTask === 'tmt_b' ? (
        <TrailMakingTaskView ageConfirmed={ageConfirmed} partB={selectedTask === 'tmt_b'} task={tmt} />
      ) : null}

      {selectedTask === 'stroop' ? <StroopTaskView ageConfirmed={ageConfirmed} task={stroop} /> : null}

      {selectedTask === 'digit_span' ? <DigitSpanTaskView ageConfirmed={ageConfirmed} task={digit} /> : null}

      {selectedTask === 'sdmt' ? <SdmtTaskView ageConfirmed={ageConfirmed} task={sdmt} /> : null}

      {selectedTask === 'clock_drawing' ? <ClockDrawingTaskView ageConfirmed={ageConfirmed} task={clock} /> : null}

      {resultView ? (
        <ScreeningResultCard
          title={resultView.title}
          status={resultView.status}
          reliability={resultView.reliability}
          reliabilityNote={resultView.reliabilityNote}
          metrics={resultView.metrics}
          chart={resultView.chart}
          interpretation={resultView.interpretation}
          whenToSeeDoctor="Periksakan ke dokter saraf atau dokter jiwa (psikiater) bila mudah lupa, sulit fokus, atau bingung waktu/tempat mulai mengganggu kegiatan sehari-hari."
          shareableSummary={resultView.shareableSummary}
          saving={session.saving}
          saveError={session.saveError}
          onRetake={resetForRetake}
          onRetrySave={() => void session.retrySaveLastResult()}
          chatHandoff={{
            instrumentTab: 'cognitive_screening',
            instrumentLabel: resultView.title,
            summary: resultView.shareableSummary,
            measurementId,
          }}
        />
      ) : null}

      <CognitiveHistoryCard
        history={session.history}
        historyError={session.historyError}
        onReload={() => void session.loadHistory()}
        onDelete={(id) => void session.handleDeleteHistory(id)}
      />
    </ClinicalDetailPage>
  );
}
