'use client';

import type { ScreeningModule } from '@/domain/entities/screening';
import { buildScanHandoffHref } from '@/domain/services/screening-flow';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import { ScreeningInterviewView } from './components/screening-interview-view';
import { ScreeningResultView } from './components/screening-result-view';
import type { ScreeningSession } from './use-screening-session';
import type { useScreeningHandshake } from './use-screening-handshake';
import type { useScreeningAnswers } from './use-screening-answers';
import type { StartModuleOptions } from './use-screening-start';

type StartModule = (mod: ScreeningModule, options?: StartModuleOptions) => Promise<void>;

export function ScreeningLoadingView({
  className,
  selectedModule,
}: {
  className: string;
  selectedModule: ScreeningModule | null;
}) {
  return (
    <div className={`w-full max-w-xl mx-auto py-12 text-center space-y-3 ${className}`}>
      <LoadingSkeleton variant="inline" label="Menyiapkan wawancara" className="mx-auto" />
      <p className="text-xs text-text-muted">
        {selectedModule
          ? `Menyiapkan wawancara ${selectedModule.title}...`
          : 'Memuat Pusat Deteksi Dini...'}
      </p>
    </div>
  );
}

interface ResultStageProps {
  className: string;
  session: ScreeningSession;
  handshake: ReturnType<typeof useScreeningHandshake>;
  startModule: StartModule;
  onOpenHistory: () => void;
}

export function ScreeningResultStage({
  className,
  session,
  handshake,
  startModule,
  onOpenHistory,
}: ResultStageProps) {
  const { selectedModule, evaluation, activeJourneyId, answers, setSelectedModule } = session;
  if (!selectedModule || !evaluation) return null;
  return (
    <ScreeningResultView
      className={className}
      selectedModule={selectedModule}
      evaluation={evaluation}
      buildScanHref={(tab) =>
        buildScanHandoffHref(tab, evaluation.recordId, activeJourneyId ?? undefined)
      }
      showHandshakeSuccess={handshake.showHandshakeSuccess}
      handshakeSession={handshake.handshakeSession}
      isGeneratingHandshake={handshake.isGeneratingHandshake}
      handshakeError={handshake.handshakeError}
      copiedSessionId={handshake.copiedSessionId}
      onCopySessionId={handshake.copySessionId}
      onGenerateHandshake={() => handshake.generateHandshake(selectedModule, evaluation, answers)}
      onBackToCatalog={() => setSelectedModule(null)}
      onRestartScreening={() =>
        startModule(selectedModule, { resetDraft: true, ignoreConflict: true })
      }
      onOpenHistory={onOpenHistory}
    />
  );
}

interface InterviewStageProps {
  className: string;
  session: ScreeningSession;
  handlers: ReturnType<typeof useScreeningAnswers>;
}

export function ScreeningInterviewStage({ className, session, handlers }: InterviewStageProps) {
  const { selectedModule, currentQuestion } = session;
  if (!selectedModule || !currentQuestion) return null;
  return (
    <ScreeningInterviewView
      className={className}
      selectedModule={selectedModule}
      currentQuestion={currentQuestion}
      questionNumber={session.history.length + 1}
      canGoBack={session.history.length > 0}
      numericInput={session.numericInput}
      onChangeNumericInput={session.setNumericInput}
      onCommitNumericAnswer={handlers.handleCommitNumericAnswer}
      selectedMultiOptions={session.selectedMultiOptions}
      onToggleMultiOption={handlers.handleToggleMultiOption}
      onCommitMultiAnswer={handlers.handleCommitMultiAnswer}
      onSelectOption={handlers.handleSelectOption}
      onGoBack={handlers.handleGoBack}
      onSkipOrUnknown={handlers.handleSkipOrUnknown}
      showRedFlagDialog={session.showRedFlagDialog}
      lastRedFlagText={session.lastRedFlagText}
      onDismissRedFlagDialog={() => session.setShowRedFlagDialog(false)}
    />
  );
}
