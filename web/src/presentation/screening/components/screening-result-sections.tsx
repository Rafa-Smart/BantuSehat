'use client';

import Link from 'next/link';
import type { ScreeningEvaluation, ScreeningModule } from '@/domain/entities/screening';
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
    <div className="scr-head">
      <button type="button" onClick={onBackToCatalog} className="scr-head__back">
        &larr; Beranda Skrining
      </button>
      <span className="scr-head__title">{selectedModule.title}</span>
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
    <section aria-label="Hasil risiko" className={`scr-hero scr-hero--${evaluation.riskLevel}`}>
      <div className="scr-hero__top">
        <UiGlyph name={isEmergency || isHigh ? 'emergency' : isMedium ? 'alert' : 'check'} size={28} />
        <span className={`scr-hero__chip ${isEmergency ? 'animate-pulse' : ''}`}>{RISK_LEVEL_LABEL[evaluation.riskLevel]}</span>
      </div>

      <h2 className="scr-hero__title">{evaluation.title}</h2>
      <p className="scr-hero__summary">{evaluation.summary}</p>

      <div className="scr-hero__foot">
        <span className="scr-hero__score">Skor Risiko: <strong>{evaluation.score}</strong></span>
        <span>Dihitung otomatis dari jawaban Anda (bukan oleh AI)</span>
      </div>
    </section>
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
    <section className="scr-card">
      <h2 className="scr-card__title">Mengapa Risiko Ini Terdeteksi?</h2>

      {evaluation.redFlags.length > 0 && (
        <div className="scr-flags">
          <span className="scr-flags__label">Tanda Bahaya (Red Flag):</span>
          <ul>
            {evaluation.redFlags.map((rf, idx) => (
              <li key={idx}>{rf}</li>
            ))}
          </ul>
        </div>
      )}

      {evaluation.triggeredRules.length > 0 && (
        <ul className="scr-rules">
          {evaluation.triggeredRules.map((rule, idx) => (
            <li key={idx} className="scr-rule">
              <span>{rule.description}</span>
              {rule.scoreImpact > 0 && <span className="scr-rule__points">+{rule.scoreImpact} poin</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function ScreeningNextStepsCard({ evaluation }: { evaluation: ScreeningEvaluation }) {
  return (
    <section className="scr-card">
      <h2 className="scr-card__title">Langkah Selanjutnya yang Disarankan</h2>
      <ol className="scr-steps">
        {evaluation.nextSteps.map((step, idx) => (
          <li key={idx} className="scr-step">
            <span className="scr-step__no">{idx + 1}</span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
