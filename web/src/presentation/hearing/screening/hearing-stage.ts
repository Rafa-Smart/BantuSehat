import type { ScreeningStage } from '@/presentation/components/screening-flow-shell';
import type { HearingTab } from '../hearing-screening-helpers';

export interface HearingStageInput {
  activeTab: HearingTab;
  hwStarted: boolean;
  hasHwSummary: boolean;
  dinStarted: boolean;
  hasDinSummary: boolean;
  tinnitusDone: boolean;
  hasTinnitus: boolean;
  answeredCount: number;
}

export function resolveHearingStage(input: HearingStageInput): ScreeningStage {
  const { activeTab, hwStarted, hasHwSummary, dinStarted, hasDinSummary, tinnitusDone, hasTinnitus, answeredCount } = input;
  if (activeTab === 'pure_tone') {
    if (!hwStarted) return 'prepare';
    return hasHwSummary ? 'result' : 'active';
  }
  if (activeTab === 'din') {
    if (!dinStarted) return 'prepare';
    return hasDinSummary ? 'result' : 'active';
  }
  if (tinnitusDone) return 'result';
  if (!hasTinnitus) return 'prepare';
  return answeredCount >= 25 ? 'result' : 'active';
}
