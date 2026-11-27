'use client';

import { UiGlyph } from '../components/ui-glyph';

import { useState } from 'react';

export interface IntegritySealCardProps {
  digitalSignatureSha256: string;
  verificationQrUrl?: string;
  legalDisclaimer: string;
}

export function IntegritySealCard({
  digitalSignatureSha256,
  verificationQrUrl,
  legalDisclaimer,
}: IntegritySealCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(digitalSignatureSha256);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // Fallback silent failure
    }
  };

  return (
    <div
      aria-label="Verifikasi Integritas Rekam Medis Elektronik"
      className="p-5 bg-surface-pure border border-sky-200 rounded-2xl shadow-xs"
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-start gap-3">
          <div
            className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 font-mono text-base select-none shrink-0"
            aria-hidden="true"
          >
            <UiGlyph name="shield" size={24} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-navy-900">
              Verifikasi Integritas Dokumen RME
            </h3>
            <p className="text-xs text-text-muted mt-0.5">
              Stempel kriptografis SHA-256 untuk membuktikan catatan asli dan belum diubah.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          aria-label={copied ? 'Kode SHA-256 berhasil disalin' : 'Salin kode integritas SHA-256'}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-navy-800 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 active:scale-95 transition shrink-0"
        >
          <span aria-hidden="true" className="font-mono text-xs">
            {copied ? '✓' : '⧉'}
          </span>
          <span>{copied ? 'Tersalin' : 'Salin Hash'}</span>
        </button>
      </div>

      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 mb-3">
        <div className="text-[11px] font-medium text-text-muted mb-1">
          Digital Signature Hash (SHA-256):
        </div>
        <div className="font-mono text-xs text-navy-900 break-all select-all leading-relaxed">
          {digitalSignatureSha256}
        </div>
      </div>

      {verificationQrUrl && verificationQrUrl.trim().length > 0 && (
        <div className="mb-3">
          <a
            href={verificationQrUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 hover:text-sky-700 hover:underline"
          >
            <span>Verifikasi di Portal SatuSehat Kemenkes</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      )}

      {legalDisclaimer && legalDisclaimer.trim().length > 0 && (
        <div className="pt-3 border-t border-sky-100 flex items-start gap-2 text-xs text-text-muted">
          <span aria-hidden="true" className="text-sky-600 shrink-0 mt-0.5">ℹ</span>
          <p className="leading-relaxed">{legalDisclaimer}</p>
        </div>
      )}
    </div>
  );
}
