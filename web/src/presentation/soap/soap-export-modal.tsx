'use client';

import { UiGlyph } from '../components/ui-glyph';

import { useState } from 'react';
import type { ExportedDocument } from '@/domain/entities/soap';

export interface SoapExportModalProps {
  document: ExportedDocument;
  isOpen: boolean;
  onClose: () => void;
}

async function copyDocumentSource(content: string, setCopied: (v: boolean) => void) {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  } catch {
    // Fallback silent failure
  }
}

function downloadDocument(content: string, filename: string) {
  try {
    const blob = new Blob([content], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement('a');
    a.href = url;
    a.download = filename;
    window.document.body.appendChild(a);
    a.click();
    window.document.body.removeChild(a);
    URL.revokeObjectURL(url);
  } catch {
    // Fallback
  }
}

// Print through a hidden iframe instead of writing into a new window. The
// iframe has no allow-scripts, so anything inside the exported HTML cannot run
// with the app's origin. Only the document itself is printed.
function printDocument(content: string) {
  const frame = window.document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  frame.sandbox.value = 'allow-same-origin allow-modals';
  frame.srcdoc = content;
  frame.onload = () => {
    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    } catch {
      window.print();
    } finally {
      setTimeout(() => frame.remove(), 1000);
    }
  };
  window.document.body.appendChild(frame);
}

export function SoapExportModal({
  document,
  isOpen,
  onClose,
}: SoapExportModalProps) {
  const [activeTab, setActiveTab] = useState<'preview' | 'source'>('preview');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="soap-export-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-navy-900/60 backdrop-blur-sm animate-fade-in"
    >
      <div className="relative w-full max-w-4xl max-h-[90vh] flex flex-col bg-surface-pure rounded-3xl border border-sky-200 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-sky-100 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 font-bold text-lg select-none shrink-0"
              aria-hidden="true"
            >
              <UiGlyph name="document" size={23} />
            </div>
            <div>
              <h2
                id="soap-export-modal-title"
                className="text-base sm:text-lg font-bold text-navy-900 tracking-tight"
              >
                Dokumen Resmi Rekam Medis (RME)
              </h2>
              <p className="text-xs text-text-muted mt-0.5">
                Kop resmi rekam medis terstandarisasi Permenkes No. 24/2022
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dokumen"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-text-muted hover:text-navy-900 hover:bg-slate-100 transition"
          >
            ✕
          </button>
        </div>

        {/* Tab switcher & Security Notice */}
        <div className="px-4 sm:px-6 py-2.5 bg-slate-50 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-white rounded-xl border border-slate-200 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('preview')}
              className={`px-3 py-1.5 font-bold rounded-lg transition ${
                activeTab === 'preview'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-text-muted hover:text-navy-900'
              }`}
            >
              Pratinjau Dokumen
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('source')}
              className={`px-3 py-1.5 font-bold rounded-lg transition ${
                activeTab === 'source'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-text-muted hover:text-navy-900'
              }`}
            >
              Sumber HTML
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-amber-800 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
            <UiGlyph name="lock" size={14} />
            <span className="text-[11px] font-medium">Data Terproteksi UU PDP 27/2022</span>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 overflow-auto p-4 sm:p-6 bg-slate-100/50 min-h-[300px]">
          {activeTab === 'preview' ? (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden h-full min-h-[420px]">
              <iframe
                title="Pratinjau Dokumen Rekam Medis SOAP"
                srcDoc={document.content}
                sandbox="allow-same-origin"
                className="w-full h-full min-h-[420px] border-0"
              />
            </div>
          ) : (
            <div className="p-4 bg-slate-900 rounded-2xl border border-slate-800 text-slate-100 font-mono text-xs overflow-auto max-h-[450px]">
              <pre className="whitespace-pre-wrap break-all leading-relaxed">
                {document.content}
              </pre>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-5 bg-surface-pure border-t border-sky-100 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-text-muted font-mono">
            {document.filename}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void copyDocumentSource(document.content, setCopied)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-navy-800 bg-surface-pure border border-sky-200 rounded-xl hover:bg-sky-50 active:scale-95 transition"
            >
              <span>{copied ? '✓' : '⧉'}</span>
              <span>{copied ? 'Tersalin' : 'Salin HTML'}</span>
            </button>

            <button
              type="button"
              onClick={() => printDocument(document.content)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-navy-800 bg-surface-pure border border-sky-200 rounded-xl hover:bg-sky-50 active:scale-95 transition"
            >
              <UiGlyph name="print" size={15} />
              <span>Cetak Dokumen</span>
            </button>

            <button
              type="button"
              onClick={() => downloadDocument(document.content, document.filename || 'rekam-medis-soap.html')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-sky-600 rounded-xl hover:bg-sky-700 active:scale-95 transition shadow-xs"
            >
              <span>⬇</span>
              <span>Unduh Berkas</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
