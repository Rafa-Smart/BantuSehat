'use client';

import Link from 'next/link';
import type { ScreeningEvaluation, ScreeningModule } from '@/domain/entities/screening';
import { FrostedGlassCard } from '../../components/frosted-glass-card';
import { UiGlyph } from '../../components/ui-glyph';
import { EmergencySirenIcon, NearMeIcon } from '../../components/icons';
import { InterviewEvidenceButton } from '../evidence/interview-evidence-button';

export function ScreeningResultHeader({
  selectedModule,
  moduleVersion,
  onBackToCatalog,
}: {
  selectedModule: ScreeningModule;
  moduleVersion: string | null;
  onBackToCatalog: () => void;
}) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
      <button
        type="button"
        onClick={onBackToCatalog}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-800 hover:text-teal-700 transition-colors cursor-pointer"
      >
        &larr; Beranda Skrining
      </button>
      <span className="text-right text-xs text-text-muted">{selectedModule.title}</span>
      <InterviewEvidenceButton module={selectedModule} moduleVersion={moduleVersion} />
    </div>
  );
}

const RISK_LEVEL_LABEL: Record<ScreeningEvaluation['riskLevel'], string> = {
  emergency: 'Gawat Darurat',
  high: 'Risiko Tinggi',
  medium: 'Risiko Sedang',
  low: 'Risiko Rendah',
};

export function ScreeningRiskCard({ evaluation }: { evaluation: ScreeningEvaluation }) {
  const isEmergency = evaluation.riskLevel === 'emergency';
  const isHigh = evaluation.riskLevel === 'high';
  const isMedium = evaluation.riskLevel === 'medium';
  return (
    <FrostedGlassCard
      radius={22}
      padding="p-5"
      className={`border text-left shadow-sm ${
        isEmergency
          ? 'bg-rose-50 border-rose-300'
          : isHigh
            ? 'bg-orange-50 border-orange-200'
            : isMedium
              ? 'bg-amber-50 border-amber-200'
              : 'bg-emerald-50 border-emerald-200'
      }`}
    >
      <div className="flex items-center justify-between mb-3">
        <UiGlyph name={isEmergency || isHigh ? 'emergency' : isMedium ? 'alert' : 'check'} size={28} />
        <span
          className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border shadow-xs ${
            isEmergency
              ? 'bg-rose-600 text-white border-rose-700 animate-pulse'
              : isHigh
                ? 'bg-rose-100 text-rose-800 border-rose-300'
                : isMedium
                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                  : 'bg-emerald-100 text-emerald-800 border-emerald-300'
          }`}
        >
          {RISK_LEVEL_LABEL[evaluation.riskLevel]}
        </span>
      </div>

      <h2 className="text-lg font-extrabold text-navy-800 mb-1">
        {evaluation.title}
      </h2>
      <p className="text-xs sm:text-sm text-text-muted leading-relaxed">
        {evaluation.summary}
      </p>

      <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between text-xs text-text-muted">
        <span>Skor Risiko: <strong>{evaluation.score}</strong></span>
        <span>Dihitung otomatis dari jawaban Anda (bukan oleh AI)</span>
      </div>
    </FrostedGlassCard>
  );
}

export function ScreeningEmergencyBanner() {
  return (
    <div className="p-4 bg-red-600 text-white rounded-2xl shadow-md space-y-2">
      <div className="flex items-center gap-2 font-black text-sm">
        <EmergencySirenIcon size={20} />
        <span>PERHATIAN MEDIS SEGERA DIBUTUHKAN!</span>
      </div>
      <p className="text-xs leading-relaxed text-red-50">
        Terdeteksi tanda bahaya kritis (Red Flag). Mohon segera menuju fasilitas gawat darurat (IGD) atau hubungi ambulans 119.
      </p>
      <div className="pt-2 flex gap-2">
        <Link
          href="/sos"
          className="px-4 py-2 bg-white text-red-700 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
        >
          <UiGlyph name="emergency" size={15} /><span>Hubungi 119 / SOS</span>
        </Link>
        <Link
          href="/app/radar"
          className="px-4 py-2 bg-red-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border border-red-500 shadow-sm"
        >
          <NearMeIcon size={14} />
          <span>Radar IGD Terdekat</span>
        </Link>
      </div>
    </div>
  );
}

export function ScreeningReasonsCard({ evaluation }: { evaluation: ScreeningEvaluation }) {
  return (
    <FrostedGlassCard radius={20} padding="p-4 sm:p-5" className="bg-white/95 border-slate-200/90 space-y-3">
      <h2 className="text-xs font-bold text-navy-800 uppercase tracking-wider">
        Mengapa Risiko Ini Terdeteksi?
      </h2>

      {evaluation.redFlags.length > 0 && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl space-y-1">
          <span className="text-[11px] font-bold text-rose-900 block">
            Tanda Bahaya (Red Flag):
          </span>
          <ul className="list-disc list-inside text-xs text-rose-800 font-medium space-y-0.5">
            {evaluation.redFlags.map((rf, idx) => (
              <li key={idx}>{rf}</li>
            ))}
          </ul>
        </div>
      )}

      {evaluation.triggeredRules.length > 0 && (
        <div className="space-y-1.5">
          {evaluation.triggeredRules.map((rule, idx) => (
            <div
              key={idx}
              className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-start justify-between gap-2 text-xs"
            >
              <span className="text-slate-800 font-medium leading-relaxed">
                • {rule.description}
              </span>
              {rule.scoreImpact > 0 && (
                <span className="shrink-0 text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                  +{rule.scoreImpact} poin
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </FrostedGlassCard>
  );
}

export function ScreeningNextStepsCard({ evaluation }: { evaluation: ScreeningEvaluation }) {
  return (
    <FrostedGlassCard radius={20} padding="p-4 sm:p-5" className="bg-white/95 border-slate-200/90 space-y-3">
      <h2 className="text-xs font-bold text-navy-800 uppercase tracking-wider">
        Langkah Selanjutnya yang Disarankan
      </h2>
      <ul className="space-y-2 text-xs">
        {evaluation.nextSteps.map((step, idx) => (
          <li key={idx} className="flex items-start gap-2 text-slate-800">
            <span className="w-5 h-5 rounded-full bg-teal-100 text-teal-800 font-bold flex items-center justify-center shrink-0 text-[11px]">
              {idx + 1}
            </span>
            <span className="leading-relaxed font-medium">{step}</span>
          </li>
        ))}
      </ul>
    </FrostedGlassCard>
  );
}
