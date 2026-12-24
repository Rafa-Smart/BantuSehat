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
    <div className={`w-full max-w-5xl mx-auto space-y-5 pb-20 sm:pb-8 text-left ${className}`}>
      <InterviewHeader
        onGoBack={onGoBack}
        questionNumber={questionNumber}
        currentQuestion={currentQuestion}
        selectedModule={selectedModule}
      />

      {/* Layar lebar: pertanyaan (tetap terlihat) di kiri, jawaban di kanan. */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-6">
        <div className="space-y-4 lg:sticky lg:top-6">
          <InterviewQuestionCard currentQuestion={currentQuestion} />
          {currentQuestion.options.some((opt) => opt.triggersHandoff) && (
            <InterviewHandoffShortcuts currentQuestion={currentQuestion} />
          )}
        </div>

        <div className="space-y-4">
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
          <InterviewFooter canGoBack={canGoBack} onGoBack={onGoBack} />
        </div>
      </div>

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
