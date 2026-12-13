import type { SpiralSummary, TappingSummary } from '@/domain/services/motor-assessment';
import type { ScreeningStage } from '@/presentation/components/screening-flow-shell';
import type { MotorTab } from './motor-constants';

/** Tahap stepper: spiral mengikuti hasil/goresan, tapping mengikuti hitung mundur/hasil. */
export function resolveMotorStage(input: {
  tab: MotorTab;
  activeSpiral: SpiralSummary | null;
  pointCount: number;
  tapRunning: boolean;
  activeTap: TappingSummary | null;
}): ScreeningStage {
  const { tab, activeSpiral, pointCount, tapRunning, activeTap } = input;
  return tab === 'spiral'
    ? activeSpiral
      ? 'result'
      : pointCount > 0
        ? 'active'
        : 'prepare'
    : tapRunning
      ? 'active'
      : activeTap
        ? 'result'
        : 'prepare';
}
