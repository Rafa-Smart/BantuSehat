'use client';

import type { JourneyScanTab } from '@/domain/entities/clinical-journey';
import type { ScreeningEvaluation, ScreeningModule } from '@/domain/entities/screening';
import { buildScreeningPrefillQuery } from '@/domain/services/screening-flow';
import {
  JourneyContextGuardModal,
  resolveJourneyTargetLabel,
} from '../../journey/journey-context-guard-modal';
import { ScreeningHandshakeCard } from './screening-handshake-card';
import {
  ScreeningEmergencyActions,
  ScreeningHandoffButtons,
  ScreeningResultFooterButtons,
  ScreeningStandardActions,
} from './screening-result-actions';
import {
  ScreeningEmergencyBanner,
  ScreeningNextStepsCard,
  ScreeningReasonsCard,
  ScreeningResultHeader,
  ScreeningRiskCard,
} from './screening-result-sections';
import { useResultJourneyGuard } from './use-result-journey-guard';

export interface ScreeningResultViewProps {
  className?: string;
  selectedModule: ScreeningModule;
  evaluation: ScreeningEvaluation;
  buildScanHref: (tab: JourneyScanTab) => string;
  showHandshakeSuccess: boolean;
  handshakeSession: {
    handshakeId: string;
    pin: string;
    expiresAt: string;
    webReviewUrl?: string;
  } | null;
  isGeneratingHandshake: boolean;
  handshakeError: string | null;
  copiedSessionId: boolean;
  onCopySessionId: (handshakeId: string) => void;
  onGenerateHandshake: () => void;
  onBackToCatalog: () => void;
  onRestartScreening: () => void;
  onOpenHistory: () => void;
}

export function ScreeningResultView({
  className = '',
  selectedModule,
  evaluation,
  buildScanHref,
  showHandshakeSuccess,
  handshakeSession,
  isGeneratingHandshake,
  handshakeError,
  copiedSessionId,
  onCopySessionId,
  onGenerateHandshake,
  onBackToCatalog,
  onRestartScreening,
  onOpenHistory,
}: ScreeningResultViewProps) {
  const guard = useResultJourneyGuard();
  const { activeJourney, pendingGuard, setPendingGuard } = guard;

  const isEmergency = evaluation.riskLevel === 'emergency';
  const prefillPrompt = buildScreeningPrefillQuery(selectedModule.title, evaluation);

  return (
    <div className={`w-full max-w-xl mx-auto space-y-5 pb-20 sm:pb-8 text-left ${className}`}>
      {/* Top Header */}
      <ScreeningResultHeader
        selectedModule={selectedModule}
        moduleVersion={evaluation.moduleVersion ?? null}
        onBackToCatalog={onBackToCatalog}
      />

      {evaluation.historySaved === false ? (
        <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          Hasil skrining berhasil dihitung, tetapi riwayat belum tersimpan. Pastikan koneksi tersedia sebelum meninggalkan halaman ini.
        </div>
      ) : null}

      {/* Risk Badge Card */}
      <ScreeningRiskCard evaluation={evaluation} />

      {/* Emergency Alert Banner */}
      {isEmergency && <ScreeningEmergencyBanner />}

      {/* Triggered Rules & Red Flags Explanation */}
      {(evaluation.triggeredRules.length > 0 || evaluation.redFlags.length > 0) && (
        <ScreeningReasonsCard evaluation={evaluation} />
      )}

      {/* Next Steps Checklist */}
      {evaluation.nextSteps.length > 0 && <ScreeningNextStepsCard evaluation={evaluation} />}

      {/* Action Buttons: Handshake & Reminders */}
      <div className="space-y-3 pt-2">
        {isEmergency ? (
          <ScreeningEmergencyActions
            evaluation={evaluation}
            prefillPrompt={prefillPrompt}
            showHandshakeSuccess={showHandshakeSuccess}
            isGeneratingHandshake={isGeneratingHandshake}
            onGenerateHandshake={onGenerateHandshake}
          />
        ) : (
          <ScreeningStandardActions
            evaluation={evaluation}
            showHandshakeSuccess={showHandshakeSuccess}
            isGeneratingHandshake={isGeneratingHandshake}
            onGenerateHandshake={onGenerateHandshake}
            onConsultAi={() =>
              setPendingGuard({
                continueHref: `/app/chat?prefill=${prefillPrompt}&send=1${
                  activeJourney ? `&journey=${encodeURIComponent(activeJourney.id)}` : ''
                }`,
                freshHref: '/app/chat',
                targetLabel: resolveJourneyTargetLabel('/app/chat'),
              })
            }
          />
        )}

        {showHandshakeSuccess && handshakeSession && (
          <ScreeningHandshakeCard
            handshakeSession={handshakeSession}
            copiedSessionId={copiedSessionId}
            onCopySessionId={onCopySessionId}
            handshakeError={handshakeError}
          />
        )}

        {/* Actionable Feature Handoffs */}
        <ScreeningHandoffButtons
          evaluation={evaluation}
          buildScanHref={buildScanHref}
          onRequestGuard={setPendingGuard}
        />

        <ScreeningResultFooterButtons
          onRestartScreening={onRestartScreening}
          onOpenHistory={onOpenHistory}
        />
      </div>

      <JourneyContextGuardModal
        open={Boolean(pendingGuard)}
        journeyTitle={selectedModule.title}
        riskLevel={evaluation.riskLevel}
        targetLabel={pendingGuard?.targetLabel ?? ''}
        onContinueContext={guard.continueContext}
        onStartFresh={guard.startFresh}
        onCancel={guard.cancel}
      />
    </div>
  );
}
