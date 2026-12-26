import type { ScreeningStage } from '@/presentation/components/screening-flow-shell';

export interface HearingStageInput {
  hwStarted: boolean;
  hasHwSummary: boolean;
}

export function resolveHearingStage({ hwStarted, hasHwSummary }: HearingStageInput): ScreeningStage {
  if (!hwStarted) return 'prepare';
  return hasHwSummary ? 'result' : 'active';
}
