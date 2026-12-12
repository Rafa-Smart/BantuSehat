'use client';

import type { ScreeningOption } from '@/domain/entities/screening';
import { saveScreeningDraft } from '@/composition/journey';
import type { ScreeningSession } from './use-screening-session';
import type { useScreeningUseCases } from './use-screening-use-cases';
import { advanceScreening } from './screening-progress';

interface AnswersParams {
  session: ScreeningSession;
  useCases: ReturnType<typeof useScreeningUseCases>;
}

/** Penangan jawaban, navigasi mundur, dan input pada wawancara terpandu. */
export function useScreeningAnswers({ session, useCases }: AnswersParams) {
  const { getNextQuestionUseCase, evaluateUseCase } = useCases;
  const {
    selectedModule, currentQuestion, answers, history, selectedMultiOptions, questionLabels,
    setSelectedModule, setCurrentQuestion, setAnswers, setHistory, setEvaluation, setNumericInput,
    setSelectedMultiOptions, setIsLoading, setError, setQuestionLabels, setActiveJourneyId,
    setLastRedFlagText, setShowRedFlagDialog,
  } = session;

  const submitAnswerValue = async (questionId: string, value: unknown) => {
    if (!selectedModule) return;

    const updatedAnswers = {
      ...answers,
      [questionId]: value,
    };
    const nextHistory = [...history, questionId];
    setAnswers(updatedAnswers);
    setHistory(nextHistory);
    saveScreeningDraft(selectedModule.id, updatedAnswers, nextHistory);
    setNumericInput(1);
    setSelectedMultiOptions([]);

    setIsLoading(true);
    setError(null);
    try {
      await advanceScreening(
        { getNextQuestionUseCase, evaluateUseCase, setEvaluation, setCurrentQuestion, setQuestionLabels, setActiveJourneyId },
        selectedModule,
        updatedAnswers,
        questionLabels,
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memproses jawaban.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectOption = async (option: ScreeningOption) => {
    if (!currentQuestion) return;

    if (option.redFlag) {
      setLastRedFlagText(
        `Peringatan Tanda Bahaya: Jawaban "${option.label}" mengindikasikan kondisi yang memerlukan pemeriksaan medis segera.`,
      );
      setShowRedFlagDialog(true);
    }

    await submitAnswerValue(currentQuestion.id, option.value);
  };

  const handleCommitNumericAnswer = async (value: number) => {
    if (!currentQuestion) return;
    await submitAnswerValue(currentQuestion.id, value);
  };

  const handleToggleMultiOption = (value: string, redFlag?: boolean) => {
    if (redFlag && !selectedMultiOptions.includes(value)) {
      setLastRedFlagText(
        'Peringatan Tanda Bahaya: Gejala ini mengindikasikan kondisi kritis yang memerlukan pemeriksaan medis segera.',
      );
      setShowRedFlagDialog(true);
    }

    setSelectedMultiOptions((prev) =>
      prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value],
    );
  };

  const handleCommitMultiAnswer = async () => {
    if (!currentQuestion) return;
    await submitAnswerValue(currentQuestion.id, selectedMultiOptions);
  };

  const handleSkipOrUnknown = (_value: string) => {
    if (!currentQuestion) return;
    setError('Jawaban ini diperlukan untuk menghitung hasil. Jika belum tahu, hentikan skrining dan lanjutkan setelah informasi tersedia.');
  };

  const handleGoBack = async () => {
    if (!selectedModule || history.length === 0) {
      setSelectedModule(null);
      setCurrentQuestion(null);
      setAnswers({});
      setHistory([]);
      setEvaluation(null);
      setNumericInput(1);
      setSelectedMultiOptions([]);
      return;
    }

    const newHistory = [...history];
    const lastQuestionId = newHistory.pop();
    const updatedAnswers = { ...answers };
    if (lastQuestionId) {
      delete updatedAnswers[lastQuestionId];
    }
    setHistory(newHistory);
    setAnswers(updatedAnswers);
    setEvaluation(null);
    setNumericInput(1);
    setSelectedMultiOptions([]);

    setIsLoading(true);
    setError(null);
    try {
      const next = await getNextQuestionUseCase.execute(selectedModule.id, updatedAnswers);
      setCurrentQuestion(next.question);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal kembali ke pertanyaan sebelumnya.');
    } finally {
      setIsLoading(false);
    }
  };

  return {
    handleSelectOption,
    handleCommitNumericAnswer,
    handleToggleMultiOption,
    handleCommitMultiAnswer,
    handleSkipOrUnknown,
    handleGoBack,
  };
}
