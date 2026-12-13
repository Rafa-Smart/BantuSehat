'use client';

import { useState, useEffect } from 'react';
import type { ClinicalQuickSheetBundle } from '@/domain/entities/handshake';
import { formatSimpusSoapSummary } from '@/domain/entities/handshake';
import {
  QuickSheetMetaBar,
  QuickSheetScreeningResult,
  QuickSheetSubjectiveCard,
  QuickSheetObjectiveCard,
  QuickSheetAssessmentCard,
  QuickSheetPlanCard,
} from './clinical-quick-sheet-cards';

export interface ClinicalQuickSheetProps {
  handshakeId: string;
  bundle: ClinicalQuickSheetBundle;
  expiresAt: string;
  onOpenPrescriptionModal: () => void;
}

function calculateTimeLeft(expIso: string): string {
  try {
    const diff = Math.max(0, new Date(expIso).getTime() - Date.now());
    const mins = Math.floor(diff / 60000);
    const secs = Math.floor((diff % 60000) / 1000);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  } catch { return '10:00'; }
}

export function ClinicalQuickSheet({ bundle, expiresAt, onOpenPrescriptionModal }: ClinicalQuickSheetProps) {
  const [copySuccess, setCopySuccess] = useState(false);
  const [timeLeft, setTimeLeft] = useState<string>(() => calculateTimeLeft(expiresAt));

  useEffect(() => {
    const interval = setInterval(() => setTimeLeft(calculateTimeLeft(expiresAt)), 1000);
    return () => clearInterval(interval);
  }, [expiresAt]);

  const handleCopySimpus = async () => {
    try {
      await navigator.clipboard.writeText(formatSimpusSoapSummary(bundle));
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 3000);
    } catch { /* fallback */ }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5">
      <QuickSheetMetaBar
        bundle={bundle} timeLeft={timeLeft} copySuccess={copySuccess}
        onCopy={handleCopySimpus} onOpenPrescriptionModal={onOpenPrescriptionModal}
      />

      {bundle.screeningResult && (
        <QuickSheetScreeningResult result={bundle.screeningResult} />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <QuickSheetSubjectiveCard bundle={bundle} />
        <QuickSheetObjectiveCard bundle={bundle} />
        <QuickSheetAssessmentCard bundle={bundle} />
        <QuickSheetPlanCard bundle={bundle} onOpenPrescriptionModal={onOpenPrescriptionModal} />
      </div>
    </div>
  );
}
