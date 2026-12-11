'use client';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';

import { useState } from 'react';
import type { ChatThinkingStep } from '@/domain/entities/chat';

export function ChatThinkingSteps({
  steps,
  isStreaming = false,
}: {
  steps: readonly ChatThinkingStep[];
  isStreaming?: boolean;
}) {
  const [userExpanded, setUserExpanded] = useState<boolean | null>(null);

  if (steps.length === 0) return null;

  const isExpanded = userExpanded !== null ? userExpanded : isStreaming;
  const activeStep = steps.find((s) => s.status === 'active');
  const doneCount = steps.filter((s) => s.status === 'done').length;

  const headerLabel = isStreaming
    ? activeStep?.label || 'Sedang menganalisis keluhan Anda...'
    : `Proses analisis (${doneCount} langkah)`;

  return (
    <div
      className="mb-2.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC]/90 overflow-hidden"
      aria-label="Tahapan proses analisis AI"
    >
      <button
        type="button"
        onClick={() => setUserExpanded(!isExpanded)}
        aria-expanded={isExpanded}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-[#F1F5F9]/80 transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2 min-w-0">
          {isStreaming ? (
            <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#0284C7] opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#0284C7]" />
            </span>
          ) : (
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-emerald-600 shrink-0"
              aria-hidden="true"
            >
              <path d="M20 6 9 17l-5-5" />
            </svg>
          )}
          <span className="text-xs font-semibold text-[#334155] truncate">{headerLabel}</span>
        </span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`text-[#64748B] shrink-0 transition-transform duration-200 ${
            isExpanded ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {isExpanded && (
        <ol className="px-3 pb-2.5 pt-1 space-y-2 border-t border-[#E2E8F0]/80">
          {steps.map((step) => (
            <li key={step.id} className="flex items-start gap-2.5 text-xs">
              <span className="mt-0.5 shrink-0" aria-hidden="true">
                {step.status === 'done' ? (
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="text-emerald-600"
                  >
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                ) : step.status === 'active' ? (
                  <LoadingSkeleton variant="inline" label="Memproses langkah" />
                ) : (
                  <span className="inline-block h-2.5 w-2.5 mt-0.5 ml-0.5 rounded-full bg-[#CBD5E1]" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p
                  className={`font-semibold leading-snug ${
                    step.status === 'active' ? 'text-[#0369A1]' : 'text-[#334155]'
                  }`}
                >
                  {step.label}
                </p>
                {step.detail && (
                  <p className="text-[11px] text-[#64748B] leading-snug mt-0.5">{step.detail}</p>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
