'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  ScreeningEvaluation,
  ScreeningModule,
  ScreeningOption,
  ScreeningQuestion,
  ScreeningRecord,
} from '@/domain/entities/screening';
import {
  createJourneyFromScreening,
  extractScreeningFactsForChat,
  type ClinicalJourney,
  type JourneyScanTab,
} from '@/domain/entities/clinical-journey';
import type { IScreeningRepository } from '@/domain/repositories/screening-repository';
import { ScreeningRepositoryImpl } from '@/data/screening/screening-repository-impl';
import {
  clearScreeningDraft,
  loadScreeningDraft,
  readActiveJourney,
  saveScreeningDraft,
  writeActiveJourney,
} from '@/data/journey/journey-storage';
import { EvaluateScreeningUseCase } from '@/domain/usecases/evaluate-screening';
import { GetNextScreeningQuestionUseCase } from '@/domain/usecases/get-next-screening-question';
import { GetScreeningModulesUseCase } from '@/domain/usecases/get-screening-modules';
import { ScreeningCatalogView } from './components/screening-catalog-view';
import { ScreeningInterviewView } from './components/screening-interview-view';
import { ScreeningResultView } from './components/screening-result-view';
import { FrostedGlassCard } from '../components/frosted-glass-card';

export function buildScanHandoffHref(
  tab: JourneyScanTab,
  recordId?: string,
  journeyId?: string,
): string {
  const params = new URLSearchParams();
  params.set('tab', tab);
  params.set('from', 'screening');
  if (recordId && recordId.trim().length > 0) {
    params.set('record', recordId.trim());
  }
  if (journeyId && journeyId.trim().length > 0) {
    params.set('journey', journeyId.trim());
  }
  return `/app/scan?${params.toString()}`;
}

export function screeningRecordToEvaluation(rec: ScreeningRecord): ScreeningEvaluation {
  return {
    recordId: rec.id,
    moduleId: rec.moduleId,
    riskLevel: rec.riskLevel,
    score: rec.score,
    title: rec.title,
    summary: rec.summary,
    triggeredRules: rec.triggeredRules,
    redFlags: rec.redFlags,
    handoffTriggers: rec.handoffTriggers,
    nextSteps: rec.nextSteps,
  };
}

export function ScreeningRecordNotFoundCard({
  onViewHistory,
  onBackCatalog,
}: {
  onViewHistory: () => void;
  onBackCatalog: () => void;
}) {
  return (
    <FrostedGlassCard
      radius={22}
      padding="p-6"
      className="bg-white/95 border-amber-200 space-y-3 text-center"
    >
      <p className="text-sm font-bold text-navy-800">
        Rekaman skrining tidak ditemukan
      </p>
      <p className="text-xs text-text-muted leading-relaxed">
        Hasil skrining ini mungkin telah dihapus dari riwayat atau berasal dari sesi akun berbeda.
      </p>
      <div className="pt-2 flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={onViewHistory}
          className="min-h-11 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer transition-colors"
        >
          Lihat Semua Riwayat
        </button>
        <button
          type="button"
          onClick={onBackCatalog}
          className="min-h-11 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-navy-800 text-xs font-bold cursor-pointer transition-colors"
        >
          Pilih Modul Lain
        </button>
      </div>
    </FrostedGlassCard>
  );
}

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
  const repo = useMemo(() => repository ?? new ScreeningRepositoryImpl(), [repository]);
  const getModulesUseCase = useMemo(() => new GetScreeningModulesUseCase(repo), [repo]);
  const getNextQuestionUseCase = useMemo(() => new GetNextScreeningQuestionUseCase(repo), [repo]);
  const evaluateUseCase = useMemo(() => new EvaluateScreeningUseCase(repo), [repo]);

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
  const [showHandshakeSuccess, setShowHandshakeSuccess] = useState(false);

  // States for number input and multi-select questions
  const [numericInput, setNumericInput] = useState<number>(1);
  const [selectedMultiOptions, setSelectedMultiOptions] = useState<string[]>([]);

  // States for real Doctor Handshake session
  const [handshakeSession, setHandshakeSession] = useState<{
    handshakeId: string;
    pin: string;
    expiresAt: string;
    webReviewUrl?: string;
  } | null>(null);
  const [isGeneratingHandshake, setIsGeneratingHandshake] = useState(false);
  const [handshakeError, setHandshakeError] = useState<string | null>(null);
  const [copiedSessionId, setCopiedSessionId] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'mild' | 'chronic'>('all');
  const [activeTab, setActiveTab] = useState<'catalog' | 'history'>('catalog');
  const [recordNotFound, setRecordNotFound] = useState(false);
  const [activeJourneyId, setActiveJourneyId] = useState<string | null>(
    initialJourneyId ?? null,
  );
  const [questionLabels, setQuestionLabels] = useState<Record<string, string>>({});
  const [conflictJourney, setConflictJourney] = useState<{
    existing: ClinicalJourney;
    pendingModule: ScreeningModule;
  } | null>(null);

  const MILD_MODULE_IDS = useMemo(
    () =>
      new Set([
        'common_cold',
        'dyspepsia',
        'diarrhea',
        'tension_headache',
        'skin_allergy',
      ]),
    [],
  );

  const filteredModules = useMemo(() => {
    if (categoryFilter === 'mild') {
      return modules.filter((m) => MILD_MODULE_IDS.has(m.id));
    }
    if (categoryFilter === 'chronic') {
      return modules.filter((m) => !MILD_MODULE_IDS.has(m.id));
    }
    return modules;
  }, [modules, categoryFilter, MILD_MODULE_IDS]);

  const mildCount = useMemo(
    () => modules.filter((m) => MILD_MODULE_IDS.has(m.id)).length,
    [modules, MILD_MODULE_IDS],
  );

  const chronicCount = useMemo(
    () => modules.filter((m) => !MILD_MODULE_IDS.has(m.id)).length,
    [modules, MILD_MODULE_IDS],
  );

  const recordEvaluationJourney = useCallback(
    (
      mod: ScreeningModule,
      evalResult: ScreeningEvaluation,
      usedAnswers: Record<string, unknown>,
      labels: Record<string, string>,
    ) => {
      const facts = extractScreeningFactsForChat(usedAnswers, labels);
      const journey = createJourneyFromScreening({
        recordId: evalResult.recordId,
        moduleId: mod.id,
        moduleTitle: mod.title,
        riskLevel: evalResult.riskLevel,
        score: evalResult.score,
        summaryHighlight: evalResult.summary || evalResult.title,
        handoffTriggers: evalResult.handoffTriggers,
        knownDurationDays: facts.knownDurationDays,
        knownPainScale: facts.knownPainScale,
        redFlags: evalResult.redFlags,
        triggeredRules: evalResult.triggeredRules.map((r) => r.description),
        answeredFacts: facts.answeredFacts,
        fallbackSnapshot: {
          title: evalResult.title,
          summary: evalResult.summary,
          nextSteps: evalResult.nextSteps,
          redFlags: evalResult.redFlags,
          handoffTriggers: evalResult.handoffTriggers,
        },
      });
      writeActiveJourney(journey);
      setActiveJourneyId(journey.id);
      if (evalResult.recordId && typeof window !== 'undefined') {
        window.history.replaceState(
          null,
          '',
          `/app/skrining?record=${encodeURIComponent(evalResult.recordId)}`,
        );
      }
    },
    [],
  );

  const startModule = useCallback(
    async (
      mod: ScreeningModule,
      options?: { resetDraft?: boolean; ignoreConflict?: boolean },
    ) => {
      if (!options?.ignoreConflict) {
        const existingJourney = readActiveJourney();
        if (
          existingJourney?.screening &&
          existingJourney.screening.moduleId !== mod.id &&
          !initialModuleId
        ) {
          setConflictJourney({ existing: existingJourney, pendingModule: mod });
          return;
        }
      }

      setConflictJourney(null);
      setRecordNotFound(false);
      setSelectedModule(mod);

      let initialAnswers: Record<string, unknown> = {};
      let initialHistory: string[] = [];
      if (options?.resetDraft) {
        clearScreeningDraft(mod.id);
      } else {
        const draft = loadScreeningDraft(mod.id);
        if (draft) {
          initialAnswers = draft.answers;
          initialHistory = draft.history;
        }
      }

      setAnswers(initialAnswers);
      setHistory(initialHistory);
      setEvaluation(null);
      setNumericInput(1);
      setSelectedMultiOptions([]);
      setHandshakeSession(null);
      setShowHandshakeSuccess(false);
      setHandshakeError(null);
      setIsLoading(true);
      setError(null);
      try {
        const next = await getNextQuestionUseCase.execute(mod.id, initialAnswers);
        if (next.isComplete || !next.question) {
          const evalResult = await evaluateUseCase.execute(mod.id, initialAnswers);
          clearScreeningDraft(mod.id);
          setEvaluation(evalResult);
          setCurrentQuestion(null);
          recordEvaluationJourney(mod, evalResult, initialAnswers, questionLabels);
        } else {
          setQuestionLabels((prev) => ({
            ...prev,
            [next.question!.id]: next.question!.textDoctorStyle,
          }));
          setCurrentQuestion(next.question);
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Gagal memulai wawancara.');
      } finally {
        setIsLoading(false);
      }
    },
    [evaluateUseCase, getNextQuestionUseCase, initialModuleId, questionLabels, recordEvaluationJourney],
  );

  // Load modules (and optional saved record via ?record=) on mount
  useEffect(() => {
    let isMounted = true;
    async function load() {
      setIsLoading(true);
      setError(null);
      setRecordNotFound(false);
      try {
        const mods = await getModulesUseCase.execute();
        if (!isMounted) return;
        setModules(mods);

        if (initialRecordId) {
          const rec = await repo.getRecordDetail(initialRecordId);
          if (!isMounted) return;
          if (rec) {
            const matchedMod =
              mods.find((m) => m.id === rec.moduleId) ?? {
                id: rec.moduleId,
                title: rec.moduleTitle || rec.moduleId,
                description: rec.summary,
                category: rec.category,
                iconName: 'health',
                targetCondition: rec.moduleTitle || rec.moduleId,
              };
            const reopenedEval = screeningRecordToEvaluation(rec);
            setSelectedModule(matchedMod);
            setAnswers(rec.answers);
            setHistory(Object.keys(rec.answers));
            setEvaluation(reopenedEval);
            setCurrentQuestion(null);
            const existing = readActiveJourney();
            if (existing?.screening?.recordId === rec.id) {
              setActiveJourneyId(existing.id);
            } else {
              const facts = extractScreeningFactsForChat(rec.answers);
              const journey = createJourneyFromScreening({
                recordId: rec.id,
                moduleId: matchedMod.id,
                moduleTitle: matchedMod.title,
                riskLevel: reopenedEval.riskLevel,
                score: reopenedEval.score,
                summaryHighlight: reopenedEval.summary || reopenedEval.title,
                handoffTriggers: reopenedEval.handoffTriggers,
                knownDurationDays: facts.knownDurationDays,
                knownPainScale: facts.knownPainScale,
                redFlags: reopenedEval.redFlags,
                triggeredRules: reopenedEval.triggeredRules.map((r) => r.description),
                answeredFacts: facts.answeredFacts,
              });
              writeActiveJourney(journey);
              setActiveJourneyId(journey.id);
            }
            return;
          }

          const activeJourney = readActiveJourney();
          const snap = activeJourney?.screening?.fallbackSnapshot;
          if (activeJourney?.screening && snap) {
            const s = activeJourney.screening;
            const fallbackMod =
              mods.find((m) => m.id === s.moduleId) ?? {
                id: s.moduleId,
                title: s.moduleTitle,
                description: s.summaryHighlight,
                category: 'mild',
                iconName: 'health',
                targetCondition: s.moduleTitle,
              };
            setSelectedModule(fallbackMod);
            setEvaluation({
              recordId: s.recordId,
              moduleId: s.moduleId,
              riskLevel: s.riskLevel,
              score: s.score,
              title: snap.title,
              summary: snap.summary,
              triggeredRules: [],
              redFlags: [...snap.redFlags],
              handoffTriggers: [...snap.handoffTriggers],
              nextSteps: [...snap.nextSteps],
            });
            setCurrentQuestion(null);
            setActiveJourneyId(activeJourney.id);
            return;
          }

          setRecordNotFound(true);
          return;
        }

        if (initialModuleId) {
          const found = mods.find((m) => m.id === initialModuleId);
          if (found) {
            await startModule(found, { ignoreConflict: true });
          }
        }
      } catch (err: unknown) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : 'Gagal memuat modul skrining.');
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }
    load();
    return () => {
      isMounted = false;
    };
  }, [getModulesUseCase, initialModuleId, initialRecordId, repo, startModule]);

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
      const next = await getNextQuestionUseCase.execute(selectedModule.id, updatedAnswers);
      if (next.isComplete || !next.question) {
        const evalResult = await evaluateUseCase.execute(selectedModule.id, updatedAnswers);
        clearScreeningDraft(selectedModule.id);
        setEvaluation(evalResult);
        setCurrentQuestion(null);
        recordEvaluationJourney(selectedModule, evalResult, updatedAnswers, questionLabels);
      } else {
        setQuestionLabels((prev) => ({
          ...prev,
          [next.question!.id]: next.question!.textDoctorStyle,
        }));
        setCurrentQuestion(next.question);
      }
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

  const handleSkipOrUnknown = async (value: string) => {
    if (!currentQuestion) return;
    await submitAnswerValue(currentQuestion.id, value);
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

  const handleHandshakeToDoctor = async () => {
    if (!selectedModule || !evaluation) return;

    setIsGeneratingHandshake(true);
    setHandshakeError(null);

    const answersDesc = Object.entries(answers)
      .map(([k, v]) => `- ${k}: ${Array.isArray(v) ? v.join(', ') : String(v)}`)
      .join('\n');
    const triggeredDesc = evaluation.triggeredRules
      .map((r) => `- ${r.description} (+${r.scoreImpact} poin)`)
      .join('\n');

    const soapBundle = {
      patient: {
        id: 'patient_web_screening',
        name: 'Pasien Skrining Terpadu',
        masked_nik: '3201************',
        age: 35,
        gender: 'Unknown',
      },
      subjective: `Hasil Skrining Wawancara Terpandu: ${selectedModule.title}\nJawaban Pasien:\n${answersDesc}`,
      objective: `Tingkat Risiko: ${evaluation.riskLevel.toUpperCase()} (Skor: ${evaluation.score})\nFaktor Terpicu:\n${triggeredDesc || 'Tidak ada aturan risiko khusus terpicu.'}`,
      assessment: `Terduga/Skrining Risiko: ${evaluation.title}\nRingkasan Klinis: ${evaluation.summary}`,
      plan: `Langkah yang disarankan:\n${evaluation.nextSteps.map((s) => `- ${s}`).join('\n')}`,
      prescriptions: [],
      screening_result: {
        module_id: selectedModule.id,
        module_title: selectedModule.title,
        risk_level: evaluation.riskLevel,
        score: evaluation.score,
        title: evaluation.title,
        summary: evaluation.summary,
        triggered_rules: evaluation.triggeredRules.map((r) => ({
          rule_id: r.ruleId,
          description: r.description,
          score_impact: r.scoreImpact,
        })),
        red_flags: evaluation.redFlags,
        answers,
      },
    };

    try {
      const data = await repo.createHandshakeSession(soapBundle);
      setHandshakeSession({
        handshakeId: data.handshakeId,
        pin: data.pin,
        expiresAt: data.expiresAt,
        webReviewUrl: data.webReviewUrl,
      });
      setShowHandshakeSuccess(true);
    } catch (err: unknown) {
      // In case of unauthenticated guest user or network fallback, generate structured demo session
      const fallbackPin = Math.floor(1000 + Math.random() * 9000).toString();
      const fallbackId = `demo-${Date.now()}`;
      setHandshakeSession({
        handshakeId: fallbackId,
        pin: fallbackPin,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      });
      setShowHandshakeSuccess(true);
      if (err instanceof Error && err.message.toLowerCase().includes('masuk')) {
        setHandshakeError(
          'Catatan: Anda sedang dalam mode tamu. Untuk integrasi resep dan RME resmi faskes, silakan masuk ke akun Anda.',
        );
      }
    } finally {
      setIsGeneratingHandshake(false);
    }
  };

  // 1. Loading State
  if (isLoading && !currentQuestion && !evaluation) {
    return (
      <div className={`w-full max-w-xl mx-auto py-12 text-center space-y-3 ${className}`}>
        <div className="w-8 h-8 border-3 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs text-text-muted">
          {selectedModule
            ? `Menyiapkan wawancara ${selectedModule.title}...`
            : 'Memuat Pusat Deteksi Dini...'}
        </p>
      </div>
    );
  }

  // 1b. Rekaman ?record= tidak ditemukan
  if (recordNotFound) {
    return (
      <div className={`w-full max-w-xl mx-auto py-8 pb-20 sm:pb-8 ${className}`}>
        <ScreeningRecordNotFoundCard
          onViewHistory={() => {
            setRecordNotFound(false);
            setSelectedModule(null);
            setEvaluation(null);
            setActiveTab('history');
          }}
          onBackCatalog={() => {
            setRecordNotFound(false);
            setSelectedModule(null);
            setEvaluation(null);
            setActiveTab('catalog');
          }}
        />
      </div>
    );
  }

  // 2. Hub View (Choosing Module)
  if (!selectedModule) {
    return (
      <ScreeningCatalogView
        className={className}
        repository={repo}
        modules={modules}
        filteredModules={filteredModules}
        mildCount={mildCount}
        chronicCount={chronicCount}
        categoryFilter={categoryFilter}
        onCategoryFilterChange={setCategoryFilter}
        activeTab={activeTab}
        onActiveTabChange={setActiveTab}
        conflictJourney={conflictJourney}
        error={error}
        onStartModule={startModule}
      />
    );
  }

  // 3. Result View (Completed Screening)
  if (evaluation) {
    return (
      <ScreeningResultView
        className={className}
        selectedModule={selectedModule}
        evaluation={evaluation}
        buildScanHref={(tab) =>
          buildScanHandoffHref(tab, evaluation.recordId, activeJourneyId ?? undefined)
        }
        showHandshakeSuccess={showHandshakeSuccess}
        handshakeSession={handshakeSession}
        isGeneratingHandshake={isGeneratingHandshake}
        handshakeError={handshakeError}
        copiedSessionId={copiedSessionId}
        onCopySessionId={(handshakeId) => {
          navigator.clipboard.writeText(handshakeId);
          setCopiedSessionId(true);
          setTimeout(() => setCopiedSessionId(false), 2000);
        }}
        onGenerateHandshake={handleHandshakeToDoctor}
        onBackToCatalog={() => setSelectedModule(null)}
        onRestartScreening={() =>
          startModule(selectedModule, { resetDraft: true, ignoreConflict: true })
        }
        onOpenHistory={() => {
          setSelectedModule(null);
          setCurrentQuestion(null);
          setEvaluation(null);
          setActiveTab('history');
        }}
      />
    );
  }

  // 4. Guided Interview View (Single Question per Screen)
  if (currentQuestion) {
    return (
      <ScreeningInterviewView
        className={className}
        selectedModule={selectedModule}
        currentQuestion={currentQuestion}
        questionNumber={history.length + 1}
        canGoBack={history.length > 0}
        numericInput={numericInput}
        onChangeNumericInput={setNumericInput}
        onCommitNumericAnswer={handleCommitNumericAnswer}
        selectedMultiOptions={selectedMultiOptions}
        onToggleMultiOption={handleToggleMultiOption}
        onCommitMultiAnswer={handleCommitMultiAnswer}
        onSelectOption={handleSelectOption}
        onGoBack={handleGoBack}
        onSkipOrUnknown={handleSkipOrUnknown}
        showRedFlagDialog={showRedFlagDialog}
        lastRedFlagText={lastRedFlagText}
        onDismissRedFlagDialog={() => setShowRedFlagDialog(false)}
      />
    );
  }

  return (
    <div className={`w-full max-w-xl mx-auto space-y-4 pb-20 sm:pb-8 text-left ${className}`}>
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            setSelectedModule(null);
            setCurrentQuestion(null);
            setEvaluation(null);
            setError(null);
          }}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-800 hover:text-teal-700 transition-colors cursor-pointer"
        >
          &larr; Kembali ke Katalog Modul
        </button>
        <span className="text-xs text-text-muted">{selectedModule.title}</span>
      </div>

      <FrostedGlassCard radius={22} padding="p-6" className="bg-white/95 border-rose-200 space-y-3 text-center">
        <p className="text-sm font-bold text-navy-800">
          Pertanyaan skrining belum dapat dimuat
        </p>
        <p className="text-xs text-rose-700 leading-relaxed">
          {error || `Modul "${selectedModule.title}" belum memiliki daftar pertanyaan aktif.`}
        </p>
        <div className="pt-2 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => startModule(selectedModule)}
            className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer transition-colors"
          >
            Coba Muat Ulang
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedModule(null);
              setCurrentQuestion(null);
              setEvaluation(null);
              setError(null);
            }}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-navy-800 text-xs font-bold cursor-pointer transition-colors"
          >
            Pilih Modul Lain
          </button>
        </div>
      </FrostedGlassCard>
    </div>
  );
}
