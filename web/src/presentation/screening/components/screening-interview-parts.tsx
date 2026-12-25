'use client';

import Link from 'next/link';
import type { ScreeningModule, ScreeningOption, ScreeningQuestion } from '@/domain/entities/screening';
import { FrostedGlassCard } from '../../components/frosted-glass-card';
import { UiGlyph } from '../../components/ui-glyph';
import { EmergencySirenIcon, InfoIcon } from '../../components/icons';
import { InterviewEvidenceButton } from '../evidence/interview-evidence-button';

export function InterviewHeader({ onGoBack, questionNumber, selectedModule, currentQuestion }: {
  onGoBack: () => void;
  questionNumber: number;
  selectedModule: ScreeningModule;
  currentQuestion: ScreeningQuestion;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-2 pl-3 text-xs shadow-[0_1px_2px_rgba(8,40,56,0.04)]">
      <button
        type="button"
        onClick={onGoBack}
        className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-xl px-2 font-bold text-navy-800 hover:bg-sky-50 transition-colors cursor-pointer"
      >
        &larr; Kembali
      </button>
      <span aria-hidden="true" className="h-6 w-px shrink-0 bg-slate-200" />
      <span className="min-w-0 flex-1 truncate font-bold text-navy-900 text-[13px]">
        <span className="mr-2 rounded-full bg-sky-50 px-2.5 py-1 text-[11px] text-sky-800">Pertanyaan {questionNumber}</span>
        <span className="sr-only"> • </span>
        {selectedModule.title}
      </span>
      <InterviewEvidenceButton module={selectedModule} question={currentQuestion} />
    </div>
  );
}

/** Kalimat utama untuk pasien: bahasa awam bila ada, istilah dokter sebagai cadangan. */
function questionHeadline(question: ScreeningQuestion): string {
  return question.textPlain.trim() || question.textDoctorStyle;
}

function hasPlainRewrite(question: ScreeningQuestion): boolean {
  const plain = question.textPlain.trim();
  return plain !== '' && plain !== question.textDoctorStyle.trim();
}

export function InterviewQuestionCard({ currentQuestion }: { currentQuestion: ScreeningQuestion }) {
  return (
    <FrostedGlassCard radius={22} padding="p-5" className="bg-white/95 border-slate-200/90 shadow-sm space-y-3">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-2xl bg-teal-600 text-white flex items-center justify-center shrink-0 shadow-sm text-lg font-bold">
          <UiGlyph name="health" size={21} />
        </div>
        <div className="space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
            Pertanyaan dari BantuSehat
          </span>
          <p className="text-sm sm:text-base font-extrabold text-navy-800 leading-snug">
            {questionHeadline(currentQuestion)}
          </p>
          {hasPlainRewrite(currentQuestion) && (
            <p className="text-xs text-text-muted leading-relaxed">
              Istilah dokter: {currentQuestion.textDoctorStyle}
            </p>
          )}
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
  );
}

export function InterviewHandoffShortcuts({ currentQuestion }: { currentQuestion: ScreeningQuestion }) {
  return (
      <div className="p-3.5 bg-amber-50/90 border border-amber-200 rounded-2xl space-y-2">
        <span className="text-[11px] font-bold text-amber-900 uppercase tracking-wider block">
          Butuh Bantuan Alat Pemeriksaan?
        </span>
        <div className="flex flex-wrap gap-2">
          {currentQuestion.options.some((opt) => opt.triggersHandoff === 'wound_scan') && (
            <Link
              href="/app/scan"
              className="px-3 py-1.5 bg-white border border-amber-300 text-amber-900 rounded-xl text-xs font-bold inline-flex items-center gap-1 shadow-xs hover:bg-amber-100"
            >
              <UiGlyph name="bandage" size={15} /><span>Buka Cek Luka (WoundScan)</span>
            </Link>
          )}
          {currentQuestion.options.some((opt) => opt.triggersHandoff === 'lab_scan') && (
            <Link
              href="/app/scan"
              className="px-3 py-1.5 bg-white border border-amber-300 text-amber-900 rounded-xl text-xs font-bold inline-flex items-center gap-1 shadow-xs hover:bg-amber-100"
            >
              <UiGlyph name="document" size={15} /><span>Buka Baca Lab (LabScan)</span>
            </Link>
          )}
        </div>
      </div>
  );
}

export function InterviewNumberInput({ question, numericInput, onChangeNumericInput, onCommitNumericAnswer }: {
  question: ScreeningQuestion;
  numericInput: number;
  onChangeNumericInput: (next: number) => void;
  onCommitNumericAnswer: (val: number) => void;
}) {
  const min = question.min ?? 1;
  const max = question.max;
  const unit = question.unit ?? '';
  const value = Math.min(Math.max(numericInput, min), max ?? Number.MAX_SAFE_INTEGER);
  return (
      <div className="p-6 bg-white rounded-3xl border border-slate-200/90 shadow-xs text-center space-y-5">
        <div className="space-y-1">
          <span className="text-[11px] font-bold text-teal-700 uppercase tracking-wider block">
            Pilih atau Masukkan Jumlah
          </span>
          <span className="text-xs text-text-muted">
            Gunakan tombol minus (-) atau plus (+) di bawah
            {max !== undefined ? ` (${min} – ${max}${unit ? ` ${unit}` : ''})` : ''}:
          </span>
        </div>

        <div className="flex items-center justify-center gap-6 py-2">
          <button
            type="button"
            onClick={() => onChangeNumericInput(Math.max(min, value - 1))}
            disabled={value <= min}
            aria-label={`Kurangi ${unit || 'angka'}`}
            className="w-13 h-13 rounded-2xl bg-sky-100 hover:bg-sky-200 active:scale-95 disabled:opacity-30 text-sky-800 font-extrabold text-2xl flex items-center justify-center transition-all cursor-pointer disabled:cursor-not-allowed shadow-xs"
          >
            -
          </button>
          <div className="text-center min-w-[100px]">
            <span className="text-4xl sm:text-5xl font-black text-navy-800 font-mono tracking-tight">
              {value}
            </span>
            {unit && <span className="text-xs text-text-muted font-bold block mt-1 capitalize">{unit}</span>}
          </div>
          <button
            type="button"
            onClick={() => onChangeNumericInput(value + 1)}
            disabled={max !== undefined && value >= max}
            aria-label={`Tambah ${unit || 'angka'}`}
            className="w-13 h-13 rounded-2xl bg-sky-100 hover:bg-sky-200 active:scale-95 disabled:opacity-30 text-sky-800 font-extrabold text-2xl flex items-center justify-center transition-all cursor-pointer disabled:cursor-not-allowed shadow-xs"
          >
            +
          </button>
        </div>

        <button
          type="button"
          onClick={() => onCommitNumericAnswer(value)}
          className="w-full py-4 px-4 bg-teal-700 hover:bg-teal-800 active:scale-[0.99] text-white font-extrabold rounded-2xl text-xs sm:text-sm transition-all shadow-md cursor-pointer flex items-center justify-center gap-2"
        >
          <span>Simpan & Lanjut ke Pertanyaan Berikutnya</span>
          <span>&rarr;</span>
        </button>
      </div>
  );
}

export function InterviewMultiInput({ currentQuestion, selectedMultiOptions, onToggleMultiOption, onCommitMultiAnswer }: {
  currentQuestion: ScreeningQuestion;
  selectedMultiOptions: string[];
  onToggleMultiOption: (value: string, redFlag?: boolean) => void;
  onCommitMultiAnswer: () => void;
}) {
  return (
      <div className="space-y-3">
        <div className="p-3 bg-sky-50/70 border border-sky-100 rounded-2xl text-[11px] text-sky-900 font-medium flex items-center gap-2">
          <span className="text-base">☑️</span>
          <span>Pilih semua tanda atau gejala yang Anda alami (bisa lebih dari satu pilihan):</span>
        </div>

        <div className="space-y-2.5">
          {currentQuestion.options.map((option, idx) => {
            const isSelected = selectedMultiOptions.includes(option.value);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onToggleMultiOption(option.value, option.redFlag)}
                className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between group ${
                  isSelected
                    ? 'bg-emerald-50/90 border-emerald-500 shadow-xs'
                    : 'bg-white hover:bg-teal-50/60 border-slate-200/90 hover:border-teal-300'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center text-xs font-black transition-colors shrink-0 ${
                      isSelected
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-slate-300 bg-white'
                    }`}
                  >
                    {isSelected && '✓'}
                  </div>
                  <span
                    className={`text-xs sm:text-sm font-bold leading-snug ${
                      isSelected ? 'text-emerald-950' : 'text-navy-800 group-hover:text-teal-900'
                    }`}
                  >
                    {option.label}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onCommitMultiAnswer}
          className="w-full py-4 px-4 bg-teal-700 hover:bg-teal-800 active:scale-[0.99] text-white font-extrabold rounded-2xl text-xs sm:text-sm transition-all shadow-md cursor-pointer flex items-center justify-center gap-2"
        >
          <span>
            {selectedMultiOptions.length > 0
              ? `Lanjut (${selectedMultiOptions.length} gejala dipilih)`
              : 'Lanjut Tanpa Gejala Tambahan'}
          </span>
          <span>&rarr;</span>
        </button>
      </div>
  );
}

export function InterviewSingleInput({ currentQuestion, onSelectOption }: {
  currentQuestion: ScreeningQuestion;
  onSelectOption: (option: ScreeningOption) => void;
}) {
  return (
      <div className="space-y-2.5">
        {currentQuestion.options.map((option, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => onSelectOption(option)}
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
  );
}

export function InterviewFooter({ canGoBack, onGoBack }: {
  canGoBack: boolean;
  onGoBack: () => void;
}) {
  return (
    <div className="pt-2 flex items-center justify-between gap-3 text-xs border-t border-slate-100">
      <button
        type="button"
        onClick={onGoBack}
        disabled={!canGoBack}
        className="px-3.5 py-2 rounded-xl text-navy-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-30 disabled:hover:bg-slate-100 font-bold cursor-pointer disabled:cursor-not-allowed transition-colors inline-flex items-center gap-1.5"
      >
        <span>&larr;</span>
        <span>Pertanyaan Sebelumnya</span>
      </button>
    </div>
  );
}

export function RedFlagDialog({ lastRedFlagText, onDismissRedFlagDialog }: {
  lastRedFlagText: string | null;
  onDismissRedFlagDialog: () => void;
}) {
  return (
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
              onClick={onDismissRedFlagDialog}
              className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold cursor-pointer"
            >
              Lanjutkan Skrining
            </button>
          </div>
        </div>
      </div>
  );
}
