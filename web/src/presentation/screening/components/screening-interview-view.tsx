'use client';

import type {
  ScreeningModule,
  ScreeningOption,
  ScreeningQuestion,
} from '@/domain/entities/screening';
import {
  InterviewFooter,
  InterviewHandoffShortcuts,
  InterviewHeader,
  InterviewMultiInput,
  InterviewNumberInput,
  InterviewQuestionCard,
  InterviewSingleInput,
  RedFlagDialog,
} from './screening-interview-parts';

export interface ScreeningInterviewViewProps {
  className?: string;
  selectedModule: ScreeningModule;
  currentQuestion: ScreeningQuestion;
  questionNumber: number;
  canGoBack: boolean;
  numericInput: number;
  onChangeNumericInput: (next: number) => void;
  onCommitNumericAnswer: (val: number) => void;
  selectedMultiOptions: string[];
  onToggleMultiOption: (value: string, redFlag?: boolean) => void;
  onCommitMultiAnswer: () => void;
  onSelectOption: (option: ScreeningOption) => void;
  onGoBack: () => void;
  showRedFlagDialog: boolean;
  lastRedFlagText: string | null;
  onDismissRedFlagDialog: () => void;
}

export function ScreeningInterviewView({
  className = '',
  selectedModule,
  currentQuestion,
  questionNumber,
  canGoBack,
  numericInput,
  onChangeNumericInput,
  onCommitNumericAnswer,
  selectedMultiOptions,
  onToggleMultiOption,
  onCommitMultiAnswer,
  onSelectOption,
  onGoBack,
  showRedFlagDialog,
  lastRedFlagText,
  onDismissRedFlagDialog,
}: ScreeningInterviewViewProps) {
  return (
    <div className={`w-full max-w-xl mx-auto space-y-5 pb-20 sm:pb-8 text-left ${className}`}>
      {/* Progress & Header */}
      <InterviewHeader
        onGoBack={onGoBack}
        questionNumber={questionNumber}
        currentQuestion={currentQuestion}
        selectedModule={selectedModule}
      />

      {/* Doctor Empathetic Speech Bubble Card */}
      <InterviewQuestionCard currentQuestion={currentQuestion} />

      {/* Fast Tool Handoff Shortcuts inside Question */}
      {currentQuestion.options.some((opt) => opt.triggersHandoff) && (
        <InterviewHandoffShortcuts currentQuestion={currentQuestion} />
      )}

      {/* Elderly-Friendly Option Buttons & Input Modes */}
      {currentQuestion.type === 'number' || currentQuestion.options.length === 0 ? (
        <InterviewNumberInput
          question={currentQuestion}
          numericInput={numericInput}
          onChangeNumericInput={onChangeNumericInput}
          onCommitNumericAnswer={onCommitNumericAnswer}
        />
      ) : currentQuestion.type === 'multi' ? (
        <InterviewMultiInput
          currentQuestion={currentQuestion}
          selectedMultiOptions={selectedMultiOptions}
          onToggleMultiOption={onToggleMultiOption}
          onCommitMultiAnswer={onCommitMultiAnswer}
        />
      ) : (
        <InterviewSingleInput currentQuestion={currentQuestion} onSelectOption={onSelectOption} />
      )}

      {/* Bottom Navigation: Back */}
      <InterviewFooter canGoBack={canGoBack} onGoBack={onGoBack} />

      {/* Red Flag Warning Dialog */}
      {showRedFlagDialog && (
        <RedFlagDialog
          lastRedFlagText={lastRedFlagText}
          onDismissRedFlagDialog={onDismissRedFlagDialog}
        />
      )}
    </div>
  );
}
