'use client';

import type { ScreeningModule } from '@/domain/entities/screening';
import { FrostedGlassCard } from '../components/frosted-glass-card';

interface Props {
  className: string;
  selectedModule: ScreeningModule;
  error: string | null;
  onRetry: () => void;
  onLeave: () => void;
}

export function ScreeningQuestionUnavailable({
  className,
  selectedModule,
  error,
  onRetry,
  onLeave,
}: Props) {
  return (
    <div className={`w-full max-w-xl mx-auto space-y-4 pb-20 sm:pb-8 text-left ${className}`}>
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onLeave}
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
            onClick={onRetry}
            className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer transition-colors"
          >
            Coba Muat Ulang
          </button>
          <button
            type="button"
            onClick={onLeave}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-navy-800 text-xs font-bold cursor-pointer transition-colors"
          >
            Pilih Modul Lain
          </button>
        </div>
      </FrostedGlassCard>
    </div>
  );
}
