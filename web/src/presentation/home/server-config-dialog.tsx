'use client';

import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import { useState } from 'react';
import { checkServerReadiness, type ServerReadiness } from '@/composition/home';
import { CheckIcon } from '../components/icons';
import { UiGlyph } from '../components/ui-glyph';

export interface ServerConfigDialogProps {
  isOpen: boolean;
  onClose: () => void;
  currentUpstream?: string;
  className?: string;
}

export function ServerConfigDialog({
  isOpen,
  onClose,
  currentUpstream = 'https://rafa-smart-ai-healty-backend.hf.space',
  className = '',
}: ServerConfigDialogProps) {
  const [isPinging, setIsPinging] = useState(false);
  const [readiness, setReadiness] = useState<ServerReadiness | null>(null);
  const [readinessError, setReadinessError] = useState(false);

  if (!isOpen) return null;

  const handleTestPing = async () => {
    setIsPinging(true);
    setReadiness(null);
    setReadinessError(false);
    try {
      setReadiness(await checkServerReadiness());
    } catch {
      setReadinessError(true);
    } finally {
      setIsPinging(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="server-config-dialog-title"
      className={`fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 ${className}`}
    >
      <div className="w-full max-w-md rounded-[28px] border border-white/90 bg-white/90 p-6 text-left shadow-[0_28px_70px_rgba(13,53,76,0.18)] backdrop-blur-xl space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-navy-800">
            <UiGlyph name="settings" size={20} />
            <h2 id="server-config-dialog-title" className="text-base font-extrabold text-navy-800">
              Konfigurasi &amp; Status Server
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-text-muted hover:text-navy-800 font-bold transition-colors cursor-pointer"
            aria-label="Tutup dialog"
          >
            ✕
          </button>
        </div>

        {/* Upstream Info */}
        <div className="space-y-3 text-xs leading-relaxed">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <p className="font-bold text-slate-700 uppercase tracking-wider text-[10px]">
              Backend Upstream (Hugging Face)
            </p>
            <p className="font-mono text-[11px] text-navy-800 break-all select-all">
              {currentUpstream}
            </p>
          </div>

          <div className="p-3 rounded-xl bg-sky-50/80 border border-sky-200 space-y-1">
            <p className="font-bold text-sky-800 uppercase tracking-wider text-[10px]">
              Konektivitas Web Subsistem
            </p>
            <div className="flex items-center gap-1.5 font-semibold text-sky-900">
              <span className="h-2 w-2 rounded-full bg-sky-600" />
              <span>BFF Proxy Lokal Aktif</span>
            </div>
            <p className="text-[11px] text-sky-800/80">
              Setiap panggilan API ditransmisikan melalui Next.js BFF proxy dengan sanitasi privasi dan otentikasi session cookie.
            </p>
          </div>

          {/* Test Ping Action */}
          <div className="pt-1 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={isPinging}
              onClick={handleTestPing}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-navy-800 hover:bg-slate-50 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isPinging ? (
                <>
                  <BusySkeleton />
                  <span>Menguji...</span>
                </>
              ) : (
                <span>Uji Kesiapan /ready</span>
              )}
            </button>

            {readiness?.ready ? (
              <span className="flex items-center gap-1 text-xs font-bold text-sky-700">
                <CheckIcon size={14} />
                <span>Siap</span>
              </span>
            ) : readiness || readinessError ? (
              <span className="text-xs font-bold text-rose-600">
                Belum siap
              </span>
            ) : null}
          </div>
          {readiness && !readiness.ready ? (
            <p role="alert" className="text-xs text-rose-700">
              Pemeriksaan gagal: {Object.entries(readiness.checks).filter(([, ok]) => !ok).map(([name]) => name.toUpperCase()).join(', ') || 'koneksi atau respons server'}.
            </p>
          ) : null}
        </div>

        {/* Footer Actions */}
        <div className="pt-2 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-navy-800 hover:bg-navy-900 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
