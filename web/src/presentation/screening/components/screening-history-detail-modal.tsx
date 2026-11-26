'use client';

import React, { useEffect } from 'react';
import type { ScreeningRecord, ScreeningRiskLevel } from '@/domain/entities/screening';

export interface ScreeningHistoryDetailModalProps {
  record: ScreeningRecord | null;
  onClose: () => void;
}

function getRiskBadge(level: ScreeningRiskLevel) {
  switch (level) {
    case 'emergency':
      return {
        bg: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
        title: 'GAWAT DARURAT (EMERGENCY)',
        desc: 'Terdeteksi kondisi gawat darurat yang membutuhkan penanganan medis segera.',
      };
    case 'high':
      return {
        bg: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
        title: 'RISIKO TINGGI',
        desc: 'Diperlukan pemeriksaan langsung oleh dokter di fasilitas kesehatan.',
      };
    case 'medium':
      return {
        bg: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
        title: 'RISIKO SEDANG',
        desc: 'Disarankan pemantauan berkala dan konsultasi dengan tenaga medis.',
      };
    case 'low':
    default:
      return {
        bg: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
        title: 'RISIKO RENDAH',
        desc: 'Tidak terdeteksi tanda bahaya klinis signifikan saat pemeriksaan.',
      };
  }
}

function formatDate(isoString: string): string {
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'full',
      timeStyle: 'short',
    }).format(d);
  } catch {
    return isoString;
  }
}

export function ScreeningHistoryDetailModal({
  record,
  onClose,
}: ScreeningHistoryDetailModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!record) return null;

  const risk = getRiskBadge(record.riskLevel);
  const answersList = Object.entries(record.answers || {});

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl max-h-[90vh] flex flex-col bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/90">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                {record.category === 'chronic' ? 'Penyakit Kronis' : 'Keluhan Ringan'}
              </span>
              <span className="text-xs text-slate-400">
                {formatDate(record.createdAt)}
              </span>
            </div>
            <h3 id="modal-title" className="text-lg font-semibold text-white">
              {record.moduleTitle || record.moduleId.replace('_', ' ').toUpperCase()}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            aria-label="Tutup"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 text-sm text-slate-200">
          {/* Risk Level Banner */}
          <div className={`p-4 rounded-xl border ${risk.bg}`}>
            <div className="flex items-center justify-between mb-1">
              <span className="font-bold tracking-wide uppercase">{risk.title}</span>
              <span className="font-mono text-sm px-2 py-0.5 rounded bg-black/40 border border-white/10">
                Skor Akumulasi: {record.score}
              </span>
            </div>
            <p className="text-xs leading-relaxed opacity-90">{risk.desc}</p>
          </div>

          {/* Red flags */}
          {record.redFlags && record.redFlags.length > 0 && (
            <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-800/50">
              <h4 className="text-xs font-bold text-rose-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <span>⚠️</span> Tanda Bahaya Terdeteksi (Red Flags)
              </h4>
              <ul className="list-disc list-inside space-y-1 text-xs text-rose-200">
                {record.redFlags.map((rf, idx) => (
                  <li key={idx}>{rf}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Summary */}
          {record.summary && (
            <div>
              <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                Ringkasan Klinis
              </h4>
              <p className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/60 text-slate-200 leading-relaxed">
                {record.summary}
              </p>
            </div>
          )}

          {/* Next Steps */}
          {record.nextSteps && record.nextSteps.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                Langkah Anjuran Dokter & Tindak Lanjut
              </h4>
              <ul className="space-y-1.5 p-3.5 rounded-xl bg-slate-800/40 border border-slate-700/60 text-slate-300">
                {record.nextSteps.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs leading-relaxed">
                    <span className="text-sky-400 font-bold mt-0.5">•</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Clinical Rules Triggered */}
          {record.triggeredRules && record.triggeredRules.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                Aturan Skrining yang Terpicu
              </h4>
              <div className="space-y-1.5">
                {record.triggeredRules.map((rule, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-lg bg-slate-800/50 border border-slate-700/50 flex items-center justify-between text-xs"
                  >
                    <span className="text-slate-300">{rule.description || rule.ruleId}</span>
                    <span className="text-amber-400 font-mono font-medium ml-2 shrink-0">
                      +{rule.scoreImpact} poin
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Patient Answers Audit */}
          <div>
            <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
              Rekam Jawaban Pemeriksaan ({answersList.length} Butir)
            </h4>
            {answersList.length === 0 ? (
              <p className="text-xs text-slate-500 italic p-3 rounded-lg bg-slate-800/30">
                Tidak ada data rincian jawaban tersimpan.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {answersList.map(([key, val]) => (
                  <div
                    key={key}
                    className="p-2.5 rounded-lg bg-slate-800/40 border border-slate-700/40 text-xs"
                  >
                    <span className="text-slate-400 block font-mono text-[11px] mb-0.5">
                      {key.replace(/_/g, ' ')}:
                    </span>
                    <span className="text-slate-200 font-medium">
                      {Array.isArray(val)
                        ? val.join(', ')
                        : typeof val === 'object' && val !== null
                          ? JSON.stringify(val)
                          : String(val)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Legal / Medical Disclaimer */}
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 text-[11px] text-slate-500 leading-relaxed">
            Pemeriksaan skrining mandiri ini merupakan instrumen deteksi dini berbasis pedoman klinis (KMK/PNPK) dan tidak menggantikan diagnosis definitif dokter.
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-800 bg-slate-900/90 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-medium bg-slate-800 hover:bg-slate-700 text-white transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
