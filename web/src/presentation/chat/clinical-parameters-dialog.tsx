'use client';

import {
  CloseIcon,
  MinusCircleIcon,
  PlusCircleIcon,
  TuneIcon,
} from '@/presentation/components/icons';

export interface ClinicalParametersDialogProps {
  isOpen: boolean;
  painScale: number | null;
  durationDays: number | null;
  onPainScaleChange: (val: number | null) => void;
  onDurationDaysChange: (val: number | null) => void;
  onClose: () => void;
}

export function ClinicalParametersDialog({
  isOpen,
  painScale,
  durationDays,
  onPainScaleChange,
  onDurationDaysChange,
  onClose,
}: ClinicalParametersDialogProps) {
  if (!isOpen) return null;

  const currentPain = painScale ?? 0;
  const painLabel = painScale === null ? 'belum dicatat' : `${painScale}/10`;
  const durationLabel = durationDays === null ? 'belum dicatat' : `${durationDays} hari`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="parameters-dialog-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/40 backdrop-blur-xs transition-opacity"
    >
      <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl border border-[#BAE6FD] p-5 shadow-2xl animate-in fade-in slide-in-from-bottom duration-200">
        <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9]">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-[#F0F9FF] text-[#0284C7]">
              <TuneIcon size={18} />
            </div>
            <div>
              <h2 id="parameters-dialog-title" className="text-base sm:text-lg font-bold text-[#1E293B]">
                Parameter klinis
              </h2>
              <p className="text-xs text-[#64748B]">
                Nyeri {painLabel}, durasi {durationLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-[#F1F5F9] text-[#64748B] transition-colors"
            aria-label="Tutup parameter klinis"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="py-4 space-y-5">
          {/* Skala Nyeri */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs sm:text-sm font-semibold text-[#1E293B]">
                Skala nyeri
              </span>
              <span className="text-xs font-bold text-[#0F172A]">
                {painScale === null ? 'Belum dicatat' : `${painScale}/10`}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="10"
              step="1"
              value={currentPain}
              onChange={(e) => onPainScaleChange(Number(e.target.value))}
              aria-label="Skala nyeri 0 sampai 10"
              className={`w-full h-2 rounded-lg appearance-none cursor-pointer accent-[#0284C7] bg-[#E2E8F0] ${
                currentPain > 6 ? 'accent-[#F43F5E]' : ''
              }`}
            />
            {painScale !== null && (
              <div className="flex justify-end mt-1">
                <button
                  type="button"
                  onClick={() => onPainScaleChange(null)}
                  className="text-xs text-[#0284C7] hover:underline cursor-pointer"
                >
                  Hapus nilai nyeri
                </button>
              </div>
            )}
          </div>

          {/* Durasi Keluhan */}
          <div>
            <span className="text-xs sm:text-sm font-semibold text-[#1E293B] block mb-2">
              Durasi keluhan
            </span>
            <div className="flex items-center justify-between bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-2">
              <button
                type="button"
                onClick={() => {
                  const next = Math.max(0, (durationDays ?? 0) - 1);
                  onDurationDaysChange(next);
                }}
                disabled={durationDays === 0}
                aria-label="Kurangi durasi keluhan"
                className="p-1.5 rounded-lg hover:bg-white text-[#64748B] disabled:opacity-40 transition-colors cursor-pointer"
              >
                <MinusCircleIcon size={20} />
              </button>

              <span className="text-xs sm:text-sm font-bold text-[#0F172A]">
                {durationDays === null ? 'Belum dicatat' : `${durationDays} hari`}
              </span>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    const next = Math.min(365, (durationDays ?? 0) + 1);
                    onDurationDaysChange(next);
                  }}
                  disabled={(durationDays ?? 0) >= 365}
                  aria-label="Tambah durasi keluhan"
                  className="p-1.5 rounded-lg hover:bg-white text-[#64748B] disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <PlusCircleIcon size={20} />
                </button>

                {durationDays !== null && (
                  <button
                    type="button"
                    onClick={() => onDurationDaysChange(null)}
                    aria-label="Hapus durasi keluhan"
                    className="p-1.5 rounded-lg hover:bg-white text-[#94A3B8] hover:text-[#EF4444] transition-colors cursor-pointer"
                  >
                    <CloseIcon size={16} />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="pt-2">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 px-4 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] active:scale-[0.99] text-white text-xs sm:text-sm font-bold transition-all shadow-xs cursor-pointer"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}
