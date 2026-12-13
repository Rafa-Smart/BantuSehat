'use client';

import { evaluateThi25 } from '@/domain/services/thi-questionnaire';
import { BarComparisonChart } from '@/presentation/components/screening-charts';

export type ThiEvaluation = ReturnType<typeof evaluateThi25>;

export function ThiSubscaleChart({ thiEval }: { thiEval: ThiEvaluation }) {
  return (
    <BarComparisonChart
      title="Subskala THI-25 (Fungsional · Emosional · Katastropik)"
      items={[
        {
          label: 'Fungsional (11 butir)',
          value: thiEval.functionalScore,
          maxValue: 44,
          valueText: `${thiEval.functionalScore}/44`,
          colorClass: 'bg-sky-600',
        },
        {
          label: 'Emosional (9 butir)',
          value: thiEval.emotionalScore,
          maxValue: 36,
          valueText: `${thiEval.emotionalScore}/36`,
          colorClass: 'bg-teal-600',
        },
        {
          label: 'Katastropik (5 butir)',
          value: thiEval.catastrophicScore,
          maxValue: 20,
          valueText: `${thiEval.catastrophicScore}/20`,
          colorClass: 'bg-rose-600',
        },
      ]}
    />
  );
}
