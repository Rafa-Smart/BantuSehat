'use client';

import { type ClinicalJourney } from '@/domain/entities/clinical-journey';
import { buildJourneySummaryText } from '@/domain/entities/clinical-journey-views';

export function buildJourneyChatPrompt(journey: ClinicalJourney): string {
  const summary = buildJourneySummaryText(journey);
  return `Tolong jelaskan langkah aman berikutnya berdasarkan catatan perjalanan klinis saya:\n${summary}`;
}

export function ChatJourneyAttachBar({
  journey,
  onAttach,
}: {
  journey: ClinicalJourney;
  onAttach: (promptText: string) => void;
}) {
  const title = journey.screening?.moduleTitle ?? 'Perjalanan Klinis';
  return (
    <div
      role="region"
      aria-label="Lampirkan ringkasan perjalanan klinis"
      className="mb-2 rounded-2xl border border-teal-200 bg-teal-50/85 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
    >
      <div className="min-w-0">
        <p className="text-xs font-extrabold text-teal-900 truncate">
          Lampirkan Ringkasan Perjalanan ({title})
        </p>
        <p className="text-[11px] text-text-muted truncate">
          {buildJourneySummaryText(journey)}
        </p>
      </div>
      <button
        type="button"
        onClick={() => onAttach(buildJourneyChatPrompt(journey))}
        className="min-h-11 shrink-0 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer transition-colors"
      >
        Lampirkan ke Chat
      </button>
    </div>
  );
}
