'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  ScreeningEvaluation,
  ScreeningModule,
  ScreeningOption,
  ScreeningQuestion,
} from '@/domain/entities/screening';
import type { IScreeningRepository } from '@/domain/repositories/screening-repository';
import { ScreeningRepositoryImpl } from '@/data/screening/screening-repository-impl';
import { EvaluateScreeningUseCase } from '@/domain/usecases/evaluate-screening';
import { GetNextScreeningQuestionUseCase } from '@/domain/usecases/get-next-screening-question';
import { GetScreeningModulesUseCase } from '@/domain/usecases/get-screening-modules';
import { FrostedGlassCard } from '../components/frosted-glass-card';
import {
  ArrowRightIcon,
  EmergencySirenIcon,
  InfoIcon,
  NearMeIcon,
} from '../components/icons';

export interface ScreeningScreenProps {
  initialModuleId?: string;
  repository?: IScreeningRepository;
  className?: string;
}

export function ScreeningScreen({
  initialModuleId,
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

  const startModule = useCallback(
    async (mod: ScreeningModule) => {
      setSelectedModule(mod);
      setAnswers({});
      setHistory([]);
      setEvaluation(null);
      setIsLoading(true);
      setError(null);
      try {
        const next = await getNextQuestionUseCase.execute(mod.id, {});
        setCurrentQuestion(next.question);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Gagal memulai wawancara.');
      } finally {
        setIsLoading(false);
      }
    },
    [getNextQuestionUseCase],
  );

  // Load modules on mount
  useEffect(() => {
    let isMounted = true;
    async function load() {
      setIsLoading(true);
      setError(null);
      try {
        const mods = await getModulesUseCase.execute();
        if (isMounted) {
          setModules(mods);
          if (initialModuleId) {
            const found = mods.find((m) => m.id === initialModuleId);
            if (found) {
              await startModule(found);
            }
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
  }, [getModulesUseCase, initialModuleId, startModule]);

  const handleSelectOption = async (option: ScreeningOption) => {
    if (!selectedModule || !currentQuestion) return;

    if (option.redFlag) {
      setLastRedFlagText(
        `Peringatan Tanda Bahaya: Jawaban "${option.label}" mengindikasikan kondisi yang memerlukan pemeriksaan medis segera.`,
      );
      setShowRedFlagDialog(true);
    }

    const updatedAnswers = {
      ...answers,
      [currentQuestion.id]: option.value,
    };
    setAnswers(updatedAnswers);
    setHistory((prev) => [...prev, currentQuestion.id]);

    setIsLoading(true);
    setError(null);
    try {
      const next = await getNextQuestionUseCase.execute(selectedModule.id, updatedAnswers);
      if (next.isComplete || !next.question) {
        const evalResult = await evaluateUseCase.execute(selectedModule.id, updatedAnswers);
        setEvaluation(evalResult);
        setCurrentQuestion(null);
      } else {
        setCurrentQuestion(next.question);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memproses jawaban.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSkipOrUnknown = async (value: string) => {
    if (!selectedModule || !currentQuestion) return;

    const updatedAnswers = {
      ...answers,
      [currentQuestion.id]: value,
    };
    setAnswers(updatedAnswers);
    setHistory((prev) => [...prev, currentQuestion.id]);

    setIsLoading(true);
    setError(null);
    try {
      const next = await getNextQuestionUseCase.execute(selectedModule.id, updatedAnswers);
      if (next.isComplete || !next.question) {
        const evalResult = await evaluateUseCase.execute(selectedModule.id, updatedAnswers);
        setEvaluation(evalResult);
        setCurrentQuestion(null);
      } else {
        setCurrentQuestion(next.question);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memproses jawaban.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoBack = async () => {
    if (!selectedModule || history.length === 0) {
      setSelectedModule(null);
      setCurrentQuestion(null);
      setAnswers({});
      setHistory([]);
      setEvaluation(null);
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

  const handleHandshakeToDoctor = () => {
    setShowHandshakeSuccess(true);
  };

  // 1. Loading State
  if (isLoading && !currentQuestion && !evaluation && modules.length === 0) {
    return (
      <div className={`w-full max-w-xl mx-auto py-12 text-center space-y-3 ${className}`}>
        <div className="w-8 h-8 border-3 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs text-text-muted">Memuat Pusat Deteksi Dini...</p>
      </div>
    );
  }

  // 2. Hub View (Choosing Module)
  if (!selectedModule) {
    return (
      <div className={`w-full max-w-xl mx-auto space-y-6 pb-20 sm:pb-8 text-left ${className}`}>
        <header className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold uppercase tracking-wider">
            <span>🩺</span>
            <span>Pusat Deteksi Dini</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-800 tracking-tight leading-tight">
            Wawancara Terpandu
            <br />
            Ala Dokter
          </h1>
          <p className="text-xs sm:text-sm text-text-muted leading-relaxed">
            Mencegah lebih baik daripada mengobati. Deteksi dini faktor risiko penyakit umum dengan algoritma klinis deterministik Kemenkes RI.
          </p>
        </header>

        {error && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-800">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {modules.map((mod) => (
            <button
              key={mod.id}
              type="button"
              onClick={() => startModule(mod)}
              className="group block text-left rounded-3xl focus:outline-none focus:ring-2 focus:ring-teal-500 active:scale-[0.98] transition-transform cursor-pointer"
            >
              <FrostedGlassCard
                radius={22}
                padding="p-4 sm:p-5"
                className="bg-white/90 hover:bg-white border-slate-200/90 hover:border-teal-300 transition-all shadow-xs h-full flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-2xl">
                      {mod.id === 'diabetes'
                        ? '🩸'
                        : mod.id === 'dengue'
                          ? '🦟'
                          : mod.id === 'tbc'
                            ? '🫁'
                            : '🔬'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700">
                      {mod.category}
                    </span>
                  </div>
                  <h2 className="text-sm font-extrabold text-navy-800 group-hover:text-teal-700 transition-colors">
                    {mod.title}
                  </h2>
                  <p className="text-xs text-text-muted leading-relaxed line-clamp-3">
                    {mod.description}
                  </p>
                </div>

                <div className="pt-4 flex items-center justify-between text-xs font-bold text-teal-700">
                  <span>Mulai Wawancara</span>
                  <span className="group-hover:translate-x-1 transition-transform">
                    <ArrowRightIcon size={14} />
                  </span>
                </div>
              </FrostedGlassCard>
            </button>
          ))}
        </div>

        {/* Quick Tools Access */}
        <div className="pt-2 border-t border-slate-200/80 space-y-2.5">
          <h2 className="text-xs font-bold text-navy-800 uppercase tracking-wider">
            Alat Cepat Pemeriksaan
          </h2>
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <Link
              href="/app/scan"
              className="p-3 bg-white/80 hover:bg-white rounded-2xl border border-slate-200/90 text-navy-800 font-bold block"
            >
              <span className="text-lg block mb-1">📄</span>
              <span>Baca Lab</span>
            </Link>
            <Link
              href="/app/scan"
              className="p-3 bg-white/80 hover:bg-white rounded-2xl border border-slate-200/90 text-navy-800 font-bold block"
            >
              <span className="text-lg block mb-1">🩹</span>
              <span>Cek Luka</span>
            </Link>
            <Link
              href="/app/radar"
              className="p-3 bg-white/80 hover:bg-white rounded-2xl border border-slate-200/90 text-navy-800 font-bold block"
            >
              <span className="text-lg block mb-1">📍</span>
              <span>Radar Faskes</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // 3. Result View (Completed Screening)
  if (evaluation) {
    const isEmergency = evaluation.riskLevel === 'emergency';
    const isHigh = evaluation.riskLevel === 'high';
    const isMedium = evaluation.riskLevel === 'medium';

    return (
      <div className={`w-full max-w-xl mx-auto space-y-5 pb-20 sm:pb-8 text-left ${className}`}>
        {/* Top Header */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setSelectedModule(null)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-800 hover:text-teal-700 transition-colors cursor-pointer"
          >
            &larr; Beranda Skrining
          </button>
          <span className="text-xs text-text-muted">{selectedModule.title}</span>
        </div>

        {/* Risk Badge Card */}
        <FrostedGlassCard
          radius={22}
          padding="p-5"
          className={`border text-left shadow-sm ${
            isEmergency
              ? 'bg-rose-50 border-rose-300'
              : isHigh
                ? 'bg-orange-50 border-orange-200'
                : isMedium
                  ? 'bg-amber-50 border-amber-200'
                  : 'bg-emerald-50 border-emerald-200'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-3xl">
              {isEmergency ? '🚨' : isHigh ? '⚠️' : isMedium ? '⚡' : '✅'}
            </span>
            <span
              className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border shadow-xs ${
                isEmergency
                  ? 'bg-rose-600 text-white border-rose-700 animate-pulse'
                  : isHigh
                    ? 'bg-rose-100 text-rose-800 border-rose-300'
                    : isMedium
                      ? 'bg-amber-100 text-amber-900 border-amber-300'
                      : 'bg-emerald-100 text-emerald-800 border-emerald-300'
              }`}
            >
              Risiko {evaluation.riskLevel}
            </span>
          </div>

          <h2 className="text-lg font-extrabold text-navy-800 mb-1">
            {evaluation.title}
          </h2>
          <p className="text-xs sm:text-sm text-text-muted leading-relaxed">
            {evaluation.summary}
          </p>

          <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between text-xs text-text-muted">
            <span>Skor Evaluasi: <strong>{evaluation.score}</strong></span>
            <span>Algoritma Deterministik Non-LLM</span>
          </div>
        </FrostedGlassCard>

        {/* Emergency Alert Banner */}
        {isEmergency && (
          <div className="p-4 bg-red-600 text-white rounded-2xl shadow-md space-y-2">
            <div className="flex items-center gap-2 font-black text-sm">
              <EmergencySirenIcon size={20} />
              <span>PERHATIAN MEDIS SEGERA DIBUTUHKAN!</span>
            </div>
            <p className="text-xs leading-relaxed text-red-50">
              Terdeteksi tanda bahaya kritis (Red Flag). Mohon segera menuju fasilitas gawat darurat (IGD) atau hubungi ambulans 119.
            </p>
            <div className="pt-2 flex gap-2">
              <Link
                href="/sos"
                className="px-4 py-2 bg-white text-red-700 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
              >
                <span>🚨 Hubungi 119 / SOS</span>
              </Link>
              <Link
                href="/app/radar"
                className="px-4 py-2 bg-red-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border border-red-500 shadow-sm"
              >
                <NearMeIcon size={14} />
                <span>Radar IGD Terdekat</span>
              </Link>
            </div>
          </div>
        )}

        {/* Triggered Rules & Red Flags Explanation */}
        {(evaluation.triggeredRules.length > 0 || evaluation.redFlags.length > 0) && (
          <FrostedGlassCard radius={20} padding="p-4 sm:p-5" className="bg-white/95 border-slate-200/90 space-y-3">
            <h2 className="text-xs font-bold text-navy-800 uppercase tracking-wider">
              Mengapa Risiko Ini Terdeteksi?
            </h2>

            {evaluation.redFlags.length > 0 && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl space-y-1">
                <span className="text-[11px] font-bold text-rose-900 block">
                  🚩 Tanda Bahaya (Red Flag):
                </span>
                <ul className="list-disc list-inside text-xs text-rose-800 font-medium space-y-0.5">
                  {evaluation.redFlags.map((rf, idx) => (
                    <li key={idx}>{rf}</li>
                  ))}
                </ul>
              </div>
            )}

            {evaluation.triggeredRules.length > 0 && (
              <div className="space-y-1.5">
                {evaluation.triggeredRules.map((rule, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-start justify-between gap-2 text-xs"
                  >
                    <span className="text-slate-800 font-medium leading-relaxed">
                      • {rule.description}
                    </span>
                    {rule.scoreImpact > 0 && (
                      <span className="shrink-0 text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                        +{rule.scoreImpact} poin
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </FrostedGlassCard>
        )}

        {/* Next Steps Checklist */}
        {evaluation.nextSteps.length > 0 && (
          <FrostedGlassCard radius={20} padding="p-4 sm:p-5" className="bg-white/95 border-slate-200/90 space-y-3">
            <h2 className="text-xs font-bold text-navy-800 uppercase tracking-wider">
              Langkah Selanjutnya yang Disarankan
            </h2>
            <ul className="space-y-2 text-xs">
              {evaluation.nextSteps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2 text-slate-800">
                  <span className="w-5 h-5 rounded-full bg-teal-100 text-teal-800 font-bold flex items-center justify-center shrink-0 text-[11px]">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed font-medium">{step}</span>
                </li>
              ))}
            </ul>
          </FrostedGlassCard>
        )}

        {/* Action Buttons: Handshake & Reminders */}
        <div className="space-y-2.5 pt-2">
          <button
            type="button"
            onClick={handleHandshakeToDoctor}
            className="w-full py-3.5 px-4 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white font-extrabold rounded-2xl text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all cursor-pointer"
          >
            <span>🤝</span>
            <span>Serahkan ke Dokter (Doctor Handshake)</span>
          </button>

          {showHandshakeSuccess && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-900 space-y-2">
              <div className="flex items-center gap-2 font-bold">
                <span>✅</span>
                <span>Rangkuman Skrining Siap Diserahkan!</span>
              </div>
              <p className="leading-relaxed">
                Dokter di Puskesmas atau faskes dapat langsung membuka rangkuman ini melalui portal RME Dokter di{' '}
                <Link href="/periksa" className="font-bold underline text-emerald-800">
                  /periksa
                </Link>{' '}
                tanpa perlu login.
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <Link
              href="/app/pengingat"
              className="py-3 px-3 bg-white hover:bg-slate-50 border border-slate-200 text-navy-800 font-bold rounded-2xl text-xs flex items-center justify-center gap-1.5 transition-colors text-center"
            >
              <span>⏰</span>
              <span>Pasang Pengingat</span>
            </Link>

            <button
              type="button"
              onClick={() => startModule(selectedModule)}
              className="py-3 px-3 bg-white hover:bg-slate-50 border border-slate-200 text-navy-800 font-bold rounded-2xl text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>🔄</span>
              <span>Ulangi Skrining</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 4. Guided Interview View (Single Question per Screen)
  if (currentQuestion) {
    const questionNumber = history.length + 1;

    return (
      <div className={`w-full max-w-xl mx-auto space-y-5 pb-20 sm:pb-8 text-left ${className}`}>
        {/* Progress & Header */}
        <div className="flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={handleGoBack}
            className="inline-flex items-center gap-1 font-bold text-navy-800 hover:text-teal-700 transition-colors cursor-pointer"
          >
            &larr; Kembali
          </button>
          <span className="px-2.5 py-1 rounded-full bg-teal-50 text-teal-800 font-bold text-[11px] border border-teal-200/70">
            Pertanyaan {questionNumber} • {selectedModule.title}
          </span>
        </div>

        {/* Doctor Empathetic Speech Bubble Card */}
        <FrostedGlassCard radius={22} padding="p-5" className="bg-white/95 border-slate-200/90 shadow-sm space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-teal-600 text-white flex items-center justify-center shrink-0 shadow-sm text-lg font-bold">
              👨‍⚕️
            </div>
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                Dr. Healty (MediCore AI)
              </span>
              <p className="text-sm sm:text-base font-extrabold text-navy-800 leading-snug">
                {currentQuestion.textDoctorStyle}
              </p>
            </div>
          </div>

          {currentQuestion.whyAsked && (
            <div className="mt-2 p-3 bg-sky-50/80 border border-sky-100 rounded-xl flex items-start gap-2 text-xs text-sky-900">
              <span className="shrink-0 text-sky-600">
                <InfoIcon size={16} />
              </span>
              <p className="leading-relaxed">
                <strong>Mengapa dokter menanyakan ini:</strong> {currentQuestion.whyAsked}
              </p>
            </div>
          )}
        </FrostedGlassCard>

        {/* Fast Tool Handoff Shortcuts inside Question */}
        {currentQuestion.options.some((opt) => opt.triggersHandoff) && (
          <div className="p-3.5 bg-amber-50/90 border border-amber-200 rounded-2xl space-y-2">
            <span className="text-[11px] font-bold text-amber-900 uppercase tracking-wider block">
              💡 Butuh Bantuan Alat Pemeriksaan?
            </span>
            <div className="flex flex-wrap gap-2">
              {currentQuestion.options.some((opt) => opt.triggersHandoff === 'wound_scan') && (
                <Link
                  href="/app/scan"
                  className="px-3 py-1.5 bg-white border border-amber-300 text-amber-900 rounded-xl text-xs font-bold inline-flex items-center gap-1 shadow-xs hover:bg-amber-100"
                >
                  <span>🩹 Buka Cek Luka (WoundScan)</span>
                </Link>
              )}
              {currentQuestion.options.some((opt) => opt.triggersHandoff === 'lab_scan') && (
                <Link
                  href="/app/scan"
                  className="px-3 py-1.5 bg-white border border-amber-300 text-amber-900 rounded-xl text-xs font-bold inline-flex items-center gap-1 shadow-xs hover:bg-amber-100"
                >
                  <span>📄 Buka Baca Lab (LabScan)</span>
                </Link>
              )}
            </div>
          </div>
        )}

        {/* Elderly-Friendly Option Buttons */}
        <div className="space-y-2.5">
          {currentQuestion.options.map((option, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleSelectOption(option)}
              className="w-full text-left p-4 rounded-2xl bg-white hover:bg-teal-50/80 active:bg-teal-100 border border-slate-200/90 hover:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500 shadow-xs transition-all cursor-pointer flex items-center justify-between group"
            >
              <span className="text-xs sm:text-sm font-bold text-navy-800 group-hover:text-teal-900">
                {option.label}
              </span>
              <span className="w-6 h-6 rounded-full bg-slate-100 group-hover:bg-teal-600 group-hover:text-white flex items-center justify-center text-xs text-slate-500 transition-colors shrink-0">
                &rarr;
              </span>
            </button>
          ))}
        </div>

        {/* Skip & Don't Know Actions */}
        <div className="pt-2 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => handleSkipOrUnknown('tidak_tahu')}
            className="text-text-muted hover:text-navy-800 font-semibold cursor-pointer underline"
          >
            Saya Tidak Tahu
          </button>
          <button
            type="button"
            onClick={() => handleSkipOrUnknown('dilewati')}
            className="text-text-muted hover:text-navy-800 font-semibold cursor-pointer underline"
          >
            Lewati Pertanyaan &rarr;
          </button>
        </div>

        {/* Red Flag Warning Dialog */}
        {showRedFlagDialog && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-xl border border-rose-200">
              <div className="flex items-center gap-2 text-rose-600 font-black text-base">
                <EmergencySirenIcon size={24} />
                <span>Peringatan Tanda Bahaya (Red Flag)</span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                {lastRedFlagText}
              </p>
              <div className="pt-2 flex flex-col sm:flex-row gap-2">
                <Link
                  href="/sos"
                  className="px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold text-center"
                >
                  Hubungi 119 Sekarang
                </Link>
                <button
                  type="button"
                  onClick={() => setShowRedFlagDialog(false)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Lanjutkan Skrining
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
}
