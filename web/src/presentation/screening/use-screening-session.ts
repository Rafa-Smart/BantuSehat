'use client';

import { useState } from 'react';
import type {
  ScreeningEvaluation,
  ScreeningModule,
  ScreeningQuestion,
} from '@/domain/entities/screening';
import type { ClinicalJourney } from '@/domain/entities/clinical-journey';

export interface ScreeningConflictJourney {
  existing: ClinicalJourney;
  pendingModule: ScreeningModule;
}

/** Seluruh state sesi wawancara skrining (tanpa efek samping). */
export function useScreeningSession(initialJourneyId?: string) {
  const [modules, setModules] = useState<ScreeningModule[]>([]);
  const [selectedModule, setSelectedModule] = useState<ScreeningModule | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState<ScreeningQuestion | null>(null);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [history, setHistory] = useState<string[]>([]);
  const [evaluation, setEvaluation] = useState<ScreeningEvaluation | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showRedFlagDialog, setShowRedFlagDialog] = useState(false);
  const [lastRedFlagText, setLastRedFlagText] = useState<string | null>(null);

  // States for number input and multi-select questions
  const [numericInput, setNumericInput] = useState<number>(1);
  const [selectedMultiOptions, setSelectedMultiOptions] = useState<string[]>([]);

  const [recordNotFound, setRecordNotFound] = useState(false);
  const [activeJourneyId, setActiveJourneyId] = useState<string | null>(
    initialJourneyId ?? null,
  );
  const [questionLabels, setQuestionLabels] = useState<Record<string, string>>({});
  const [conflictJourney, setConflictJourney] = useState<ScreeningConflictJourney | null>(null);

  return {
    modules, setModules,
    selectedModule, setSelectedModule,
    currentQuestion, setCurrentQuestion,
    answers, setAnswers,
    history, setHistory,
    evaluation, setEvaluation,
    isLoading, setIsLoading,
    error, setError,
    showRedFlagDialog, setShowRedFlagDialog,
    lastRedFlagText, setLastRedFlagText,
    numericInput, setNumericInput,
    selectedMultiOptions, setSelectedMultiOptions,
    recordNotFound, setRecordNotFound,
    activeJourneyId, setActiveJourneyId,
    questionLabels, setQuestionLabels,
    conflictJourney, setConflictJourney,
  };
}

export type ScreeningSession = ReturnType<typeof useScreeningSession>;
