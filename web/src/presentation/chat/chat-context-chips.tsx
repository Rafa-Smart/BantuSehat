'use client';

export interface ChatContextChipsProps {
  resultContextTitle: string | null;
  onReleaseResultContext: () => void;
  clinicalReferralSource: string | null;
  text: string;
  onClearReferral: () => void;
}

/** Chip konteks hasil (dibaca AI, bisa dilepas) dan chip atribusi rujukan klinis di atas komposer. */
export function ChatContextChips({
  resultContextTitle,
  onReleaseResultContext,
  clinicalReferralSource,
  text,
  onClearReferral,
}: ChatContextChipsProps) {
  return (
    <>
      {resultContextTitle && (
        <div
          role="status"
          aria-label="Konteks hasil dibaca AI"
          className="mb-2 flex items-center justify-between gap-2 rounded-2xl bg-teal-50 border border-teal-200 px-3 py-1.5 text-xs text-teal-900"
        >
          <span className="font-bold truncate min-w-0">Konteks: {resultContextTitle}</span>
          <button
            type="button"
            onClick={onReleaseResultContext}
            className="min-h-8 text-xs font-semibold text-teal-800 hover:text-teal-950 hover:underline shrink-0 cursor-pointer"
          >
            Lepas
          </button>
        </div>
      )}

      {/* Chip Atribusi Rujukan Klinis (Zero-Retype) */}
      {clinicalReferralSource && text.trim().length > 0 && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-2xl bg-sky-50 border border-sky-200 px-4 py-2 text-xs text-sky-900 shadow-2xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-base shrink-0">📋</span>
            <span className="font-bold truncate">
              {clinicalReferralSource}
            </span>
            <span className="hidden sm:inline text-sky-700/80 text-[11px]">
              • Draf keluhan terstruktur siap dikirim
            </span>
          </div>
          <button
            type="button"
            onClick={onClearReferral}
            className="text-xs font-semibold text-sky-700 hover:text-sky-900 hover:underline shrink-0 cursor-pointer"
          >
            Bersihkan
          </button>
        </div>
      )}
    </>
  );
}
