'use client';

import { evaluateThi25 } from '@/domain/services/thi-questionnaire';
import { BarComparisonChart } from '@/presentation/components/screening-charts';

export type ThiEvaluation = ReturnType<typeof evaluateThi25>;

export function ThiSubscaleChart({ thiEval }: { thiEval: ThiEvaluation }) {
  return (
    <BarComparisonChart
      title="Skor per Bagian (Aktivitas · Perasaan · Reaksi Berat)"
      items={[
        {
          label: 'Aktivitas Sehari-hari (11 pertanyaan)',
          value: thiEval.functionalScore,
          maxValue: 44,
          valueText: `${thiEval.functionalScore}/44`,
          colorClass: 'bg-sky-600',
        },
        {
          label: 'Perasaan (9 pertanyaan)',
          value: thiEval.emotionalScore,
          maxValue: 36,
          valueText: `${thiEval.emotionalScore}/36`,
          colorClass: 'bg-teal-600',
        },
        {
          label: 'Reaksi Berat (5 pertanyaan)',
          value: thiEval.catastrophicScore,
          maxValue: 20,
          valueText: `${thiEval.catastrophicScore}/20`,
          colorClass: 'bg-rose-600',
        },
      ]}
    />
  );
}
