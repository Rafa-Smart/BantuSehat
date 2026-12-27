'use client';

import { useRouter } from 'next/navigation';
import type { JourneyScanTab } from '@/domain/entities/clinical-journey';
import type { ScreeningEvaluation, ScreeningModule } from '@/domain/entities/screening';
import { buildScreeningPrefillQuery } from '@/domain/services/screening-flow';
import { useActiveJourney } from '../../journey/use-active-journey';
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
import { writeChatResultContext } from '@/composition/chat';
import { ScreeningExplanationBlock } from './screening-explanation-sections';
import { useScreeningExplanation } from '../use-screening-explanation';

export interface ScreeningResultViewProps {
  className?: string;
  selectedModule: ScreeningModule;
  evaluation: ScreeningEvaluation;
  answers: Record<string, unknown>;
  buildScanHref: (tab: JourneyScanTab) => string;
  onBackToCatalog: () => void;
  onRestartScreening: () => void;
}

export function ScreeningResultView({
  className = '',
  selectedModule,
  evaluation,
  answers,
  buildScanHref,
  onBackToCatalog,
  onRestartScreening,
}: ScreeningResultViewProps) {
  const router = useRouter();
  const activeJourney = useActiveJourney();

  const explanation = useScreeningExplanation(evaluation.moduleId, answers);
  const isEmergency = evaluation.riskLevel === 'emergency';
  const prefillPrompt = buildScreeningPrefillQuery(selectedModule.title, evaluation);

  return (
    <div className={`w-full space-y-5 pb-20 sm:pb-8 text-left ${className}`}>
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

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-5">
      <ScreeningRiskCard evaluation={evaluation} />
      {isEmergency && <ScreeningEmergencyBanner />}
      <ScreeningExplanationBlock state={explanation} />
      </div>
      <div className="min-w-0 space-y-5 lg:sticky lg:top-4">

      {/* Triggered Rules & Red Flags Explanation */}
      {(evaluation.triggeredRules.length > 0 || evaluation.redFlags.length > 0) && (
        <ScreeningReasonsCard evaluation={evaluation} />
      )}

      {/* Next Steps Checklist */}
      {evaluation.nextSteps.length > 0 && <ScreeningNextStepsCard evaluation={evaluation} />}

      {/* Action Buttons: Simpan SOAP & Pengingat */}
      <div className="space-y-3 pt-2">
        {isEmergency ? (
          <ScreeningEmergencyActions
            evaluation={evaluation}
            prefillPrompt={prefillPrompt}
          />
        ) : (
          <ScreeningStandardActions
            evaluation={evaluation}
            onConsultAi={() => {
              writeChatResultContext({
                title: `Hasil ${selectedModule.title}`,
                sources: { screeningRecordId: evaluation.recordId ?? undefined },
              });
              router.push(
                `/app/chat?prefill=${prefillPrompt}&send=1${
                  activeJourney ? `&journey=${encodeURIComponent(activeJourney.id)}` : ''
                }`,
              );
            }}
          />
        )}

        {/* Actionable Feature Handoffs */}
        <ScreeningHandoffButtons
          evaluation={evaluation}
          buildScanHref={buildScanHref}
          onNavigate={(href) => router.push(href)}
        />

        <ScreeningResultFooterButtons onRestartScreening={onRestartScreening} />
      </div>
      </div>
      </div>
    </div>
  );
}
