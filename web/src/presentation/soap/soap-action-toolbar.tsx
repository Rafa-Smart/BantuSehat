'use client';

import { UiGlyph } from '../components/ui-glyph';

import { useState } from 'react';
import type { SoapRecord } from '@/domain/entities/soap';
import { formatSoapFullText } from '@/domain/entities/soap';

export interface SoapActionToolbarProps {
  record: SoapRecord;
  onExport: () => void | Promise<void>;
  isExporting?: boolean;
}

export function SoapActionToolbar({
  record,
  onExport,
  isExporting = false,
}: SoapActionToolbarProps) {
  const [copiedText, setCopiedText] = useState(false);

  const handleCopyFullText = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        const fullText = formatSoapFullText(record);
        await navigator.clipboard.writeText(fullText);
        setCopiedText(true);
        setTimeout(() => setCopiedText(false), 2500);
      }
    } catch {
      // Fallback
    }
  };

  return (
    <div
      aria-label="Aksi Cepat Rekam Medis"
      className="p-4 sm:p-5 bg-surface-pure border border-sky-200 rounded-2xl shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3"
    >
      <div className="flex items-center gap-3">
        <div
          className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 font-bold text-base shrink-0 select-none"
          aria-hidden="true"
        >
          ⚡
        </div>
        <div>
          <div className="text-xs sm:text-sm font-bold text-navy-900">
            Aksi Cepat Dokumen SOAP
          </div>
          <p className="text-xs text-text-muted mt-0.5">
            Salin teks lengkap rekam medis atau ekspor dokumen bertanda tangan resmi.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={handleCopyFullText}
          aria-label={
            copiedText
              ? 'Catatan SOAP berhasil disalin ke clipboard'
              : 'Salin teks lengkap catatan SOAP'
          }
          className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-navy-800 bg-slate-50 border border-slate-200 rounded-xl hover:bg-slate-100 active:scale-95 transition shadow-xs"
        >
          <span aria-hidden="true" className="font-mono text-sm leading-none">
            {copiedText ? '✓' : '⧉'}
          </span>
          <span>{copiedText ? 'Tersalin ke Clipboard' : 'Salin Teks SOAP'}</span>
        </button>

        <button
          type="button"
          onClick={onExport}
          disabled={isExporting}
          aria-label={isExporting ? 'Menyiapkan dokumen HTML' : 'Ekspor dokumen resmi HTML'}
          className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-sky-600 rounded-xl hover:bg-sky-700 active:scale-95 transition shadow-xs disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <span
            className={`font-mono text-sm leading-none ${isExporting ? 'animate-spin' : ''}`}
            aria-hidden="true"
          >
            <UiGlyph name={isExporting ? 'refresh' : 'document'} size={16} />
          </span>
          <span>{isExporting ? 'Menyiapkan Dokumen…' : 'Ekspor Dokumen Resmi'}</span>
        </button>
      </div>
    </div>
  );
}
