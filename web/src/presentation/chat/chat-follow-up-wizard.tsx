'use client';

import { useState } from 'react';
import type { ChatFollowUpQuestion } from '@/domain/entities/chat';

export interface FollowUpAnswerEntry {
  readonly questionId: string;
  readonly question: string;
  readonly answer: string;
}

export function inferClinicalPatches(entries: readonly FollowUpAnswerEntry[]): {
  durationDays?: number;
  painScale?: number;
} {
  let durationDays: number | undefined;
  let painScale: number | undefined;

  for (const entry of entries) {
    const idLower = entry.questionId.toLowerCase();
    const qLower = entry.question.toLowerCase();
    const ansLower = entry.answer.toLowerCase();

    if (idLower.includes('duration') || qLower.includes('berapa lama') || qLower.includes('durasi')) {
      if (ansLower.includes('hari ini') || ansLower.includes('< 1')) durationDays = 0;
      else if (ansLower.includes('1–2') || ansLower.includes('1-2')) durationDays = 2;
      else if (ansLower.includes('3–6') || ansLower.includes('3-6')) durationDays = 4;
      else if (ansLower.includes('minggu') || ansLower.includes('>= 1')) durationDays = 7;
    }

    if (idLower.includes('pain') || qLower.includes('nyeri')) {
      if (ansLower.includes('tidak ada nyeri') || ansLower.includes('(0)')) painScale = 0;
      else if (ansLower.includes('ringan')) painScale = 2;
      else if (ansLower.includes('sedang')) painScale = 5;
      else if (ansLower.includes('berat')) painScale = 8;
    }
  }

  return { durationDays, painScale };
}

export function formatFollowUpWizardSummary(entries: readonly FollowUpAnswerEntry[]): string {
  if (entries.length === 0) {
    return 'Saya ingin melanjutkan tanpa mengisi detail tambahan saat ini.';
  }
  const lines = entries.map((e) => `- ${e.question}: ${e.answer}`);
  return `Berikut detail tambahan saya:\n${lines.join('\n')}`;
}

export function ChatFollowUpWizard({
  questions,
  disabled = false,
  onComplete,
}: {
  questions: readonly ChatFollowUpQuestion[];
  disabled?: boolean;
  onComplete: (
    summaryText: string,
    patches: { durationDays?: number; painScale?: number },
  ) => void;
}) {
  const [step, setStep] = useState(0);
  const [collected, setCollected] = useState<FollowUpAnswerEntry[]>([]);
  const [isCustomOpen, setIsCustomOpen] = useState(false);
  const [customValue, setCustomValue] = useState('');
  const [isFinished, setIsFinished] = useState(false);

  if (questions.length === 0) return null;

  if (isFinished) {
    return (
      <div
        role="status"
        className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-xs font-bold text-emerald-900"
      >
        ✓ Detail pertanyaan lanjutan telah dikirim ({collected.length} jawaban).
      </div>
    );
  }

  const current = questions[step];
  if (!current) return null;

  const commitStepAnswer = (answerText: string | null) => {
    if (disabled) return;
    const nextCollected =
      answerText && answerText.trim().length > 0
        ? [
            ...collected,
            {
              questionId: current.id,
              question: current.question,
              answer: answerText.trim(),
            },
          ]
        : collected;

    setIsCustomOpen(false);
    setCustomValue('');

    if (step + 1 < questions.length) {
      setCollected(nextCollected);
      setStep(step + 1);
      return;
    }

    setCollected(nextCollected);
    setIsFinished(true);
    onComplete(
      formatFollowUpWizardSummary(nextCollected),
      inferClinicalPatches(nextCollected),
    );
  };

  return (
    <section
      aria-label="Pertanyaan lanjutan bertahap"
      className="mt-3 rounded-2xl border border-[#BAE6FD] bg-[#F8FAFC] p-3.5 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#0284C7]">
          {`Pertanyaan ${step + 1} dari ${questions.length}`}
        </span>
        <button
          type="button"
          disabled={disabled}
          onClick={() => commitStepAnswer(null)}
          className="text-[11px] font-semibold text-[#64748B] hover:text-[#0F172A] underline cursor-pointer disabled:opacity-50"
        >
          Lewati
        </button>
      </div>

      <p className="text-xs sm:text-sm font-bold text-[#0F172A] leading-snug">
        {current.question}
      </p>

      {current.options.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {current.options.map((opt) => (
            <button
              key={opt}
              type="button"
              disabled={disabled}
              onClick={() => commitStepAnswer(opt)}
              className="min-h-11 px-3.5 py-2 rounded-xl bg-white hover:bg-[#E0F2FE] border border-[#BAE6FD] text-[#0369A1] text-xs font-bold transition-all active:scale-[0.98] cursor-pointer disabled:opacity-50"
            >
              {opt}
            </button>
          ))}
        </div>
      )}

      {current.allowCustom && (
        <div className="pt-0.5">
          {!isCustomOpen ? (
            <button
              type="button"
              disabled={disabled}
              onClick={() => setIsCustomOpen(true)}
              className="min-h-11 px-3 py-1.5 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#334155] text-xs font-semibold cursor-pointer transition-colors disabled:opacity-50"
            >
              Tulis jawaban lain...
            </button>
          ) : (
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={customValue}
                onChange={(e) => setCustomValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && customValue.trim().length > 0) {
                    e.preventDefault();
                    commitStepAnswer(customValue);
                  }
                }}
                placeholder={current.customPlaceholder || 'Ketik jawaban singkat Anda...'}
                aria-label="Jawaban khusus"
                className="min-h-11 flex-1 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-[#0284C7]"
              />
              <button
                type="button"
                disabled={disabled || customValue.trim().length === 0}
                onClick={() => commitStepAnswer(customValue)}
                className="min-h-11 px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold cursor-pointer disabled:opacity-50 transition-colors"
              >
                {step + 1 < questions.length ? 'Lanjut' : 'Kirim Semua'}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
