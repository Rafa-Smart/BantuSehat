'use client';

import type { IScreeningRepository } from '@/domain/repositories/screening-repository';
import { ScreeningCatalogView } from './components/screening-catalog-view';
import { ScreeningRecordNotFoundCard } from './screening-record-not-found-card';
import { ScreeningQuestionUnavailable } from './screening-question-unavailable';
import {
  ScreeningInterviewStage,
  ScreeningLoadingView,
  ScreeningResultStage,
} from './screening-stages';
import { useScreeningUseCases } from './use-screening-use-cases';
import { useScreeningSession } from './use-screening-session';
import { useScreeningHandshake } from './use-screening-handshake';
import { useScreeningCatalog } from './use-screening-catalog';
import { useScreeningStart } from './use-screening-start';
import { useScreeningAnswers } from './use-screening-answers';
import { useScreeningLoader } from './use-screening-loader';

export { buildScanHandoffHref, screeningRecordToEvaluation } from '@/domain/services/screening-flow';
export { ScreeningRecordNotFoundCard };

export interface ScreeningScreenProps {
  initialModuleId?: string;
  initialRecordId?: string;
  initialJourneyId?: string;
  repository?: IScreeningRepository;
  className?: string;
}

export function ScreeningScreen({
  initialModuleId,
  initialRecordId,
  initialJourneyId,
  repository,
  className = '',
}: ScreeningScreenProps) {
  const useCases = useScreeningUseCases(repository);
  const session = useScreeningSession(initialJourneyId);
  const handshake = useScreeningHandshake(useCases.repo);
  const catalog = useScreeningCatalog(session.modules);
  const startModule = useScreeningStart({
    session,
    useCases,
    initialModuleId,
    resetHandshake: handshake.resetHandshake,
  });
  useScreeningLoader({ session, useCases, initialModuleId, initialRecordId, startModule });
  const handlers = useScreeningAnswers({ session, useCases });

  const { selectedModule, currentQuestion, evaluation } = session;

  // 1. Loading State
  if (session.isLoading && !currentQuestion && !evaluation) {
    return <ScreeningLoadingView className={className} selectedModule={selectedModule} />;
  }

  // 1b. Rekaman ?record= tidak ditemukan
  if (session.recordNotFound) {
    const leaveTo = (tab: 'catalog' | 'history') => {
      session.setRecordNotFound(false);
      session.setSelectedModule(null);
      session.setEvaluation(null);
      catalog.setActiveTab(tab);
    };
    return (
      <div className={`w-full max-w-xl mx-auto py-8 pb-20 sm:pb-8 ${className}`}>
        <ScreeningRecordNotFoundCard
          onViewHistory={() => leaveTo('history')}
          onBackCatalog={() => leaveTo('catalog')}
        />
      </div>
    );
  }

  // 2. Hub View (Choosing Module)
  if (!selectedModule) {
    return (
      <ScreeningCatalogView
        className={className}
        repository={useCases.repo}
        modules={session.modules}
        filteredModules={catalog.filteredModules}
        mildCount={catalog.mildCount}
        chronicCount={catalog.chronicCount}
        categoryFilter={catalog.categoryFilter}
        onCategoryFilterChange={catalog.setCategoryFilter}
        activeTab={catalog.activeTab}
        onActiveTabChange={catalog.setActiveTab}
        conflictJourney={session.conflictJourney}
        error={session.error}
        onStartModule={startModule}
      />
    );
  }

  // 3. Result View (Completed Screening)
  if (evaluation) {
    return (
      <ScreeningResultStage
        className={className}
        session={session}
        handshake={handshake}
        startModule={startModule}
        onOpenHistory={() => {
          session.setSelectedModule(null);
          session.setCurrentQuestion(null);
          session.setEvaluation(null);
          catalog.setActiveTab('history');
        }}
      />
    );
  }

  // 4. Guided Interview View (Single Question per Screen)
  if (currentQuestion) {
    return <ScreeningInterviewStage className={className} session={session} handlers={handlers} />;
  }

  const leaveModule = () => {
    session.setSelectedModule(null);
    session.setCurrentQuestion(null);
    session.setEvaluation(null);
    session.setError(null);
  };
  return (
    <ScreeningQuestionUnavailable
      className={className}
      selectedModule={selectedModule}
      error={session.error}
      onRetry={() => startModule(selectedModule)}
      onLeave={leaveModule}
    />
  );
}
