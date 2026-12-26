'use client';

import { useEffect, useState } from 'react';
import type { ChatThinkingStep } from '@/domain/entities/chat';

/** Kalimat bergantian saat server belum mengirim langkah nyata (gaya "sedang berpikir" aplikasi chat modern). */
const FALLBACK_PHRASES = [
  'Berpikir…',
  'Membaca keluhan Anda…',
  'Memeriksa sumber medis…',
  'Menimbang tingkat urgensi…',
  'Menyusun jawaban…',
] as const;
const ROTATE_MS = 2200;

function useRotatingPhrase(enabled: boolean): string {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % FALLBACK_PHRASES.length), ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [enabled]);
  return FALLBACK_PHRASES[index] ?? FALLBACK_PHRASES[0];
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
      strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

/**
 * Status berpikir tanpa kartu: satu baris teks yang berkilau dan berganti-ganti selama AI bekerja,
 * lalu menjadi ringkasan "Proses analisis" yang bisa dibuka. Langkah nyata ditampilkan sebagai garis waktu polos.
 */
export function ChatThinkingSteps({
  steps,
  isStreaming = false,
}: {
  steps: readonly ChatThinkingStep[];
  isStreaming?: boolean;
}) {
  const [userExpanded, setUserExpanded] = useState<boolean | null>(null);
  const activeStep = steps.find((s) => s.status === 'active');
  const phrase = useRotatingPhrase(isStreaming && !activeStep);

  if (!isStreaming && steps.length === 0) return null;

  const isExpanded = userExpanded ?? false;
  const doneCount = steps.filter((s) => s.status === 'done').length;
  const label = isStreaming ? (activeStep?.label ?? phrase) : `Proses analisis (${doneCount} langkah)`;
  const canExpand = steps.length > 0;

  return (
    <div className="chat-thinking" aria-label="Tahapan proses analisis AI">
      <button
        type="button"
        onClick={() => canExpand && setUserExpanded(!isExpanded)}
        aria-expanded={canExpand ? isExpanded : undefined}
        aria-live={isStreaming ? 'polite' : undefined}
        disabled={!canExpand}
        className="chat-thinking-toggle"
      >
        {isStreaming ? (
          <span className="chat-thinking-dot" aria-hidden="true" />
        ) : (
          <CheckIcon className="text-emerald-600 shrink-0" />
        )}
        <span key={label} className={`chat-thinking-label ${isStreaming ? 'chat-shimmer' : ''}`}>
          {label}
        </span>
        {canExpand && (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
            className={`shrink-0 text-[#94A3B8] transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`}>
            <path d="m9 6 6 6-6 6" />
          </svg>
        )}
      </button>

      {isExpanded && canExpand && (
        <ol className="chat-thinking-steps">
          {steps.map((step) => (
            <li key={step.id} className={`chat-thinking-step ${step.status}`}>
              <p className={step.status === 'active' ? 'chat-shimmer' : undefined}>
                {step.status === 'done' && <CheckIcon className="inline -mt-0.5 mr-1.5 text-emerald-600" />}
                {step.label}
              </p>
              {step.detail && <p className="chat-thinking-detail">{step.detail}</p>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
