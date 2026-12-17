import type { LabReportedPercentage } from '@/domain/entities/scanner';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';

const numberFormat = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });

export function LabReportedPercentages({ items }: { items?: LabReportedPercentage[] }) {
  if (!items?.length) return null;

  return (
    <FrostedGlassCard radius={16} padding="p-4">
      <h3 className="font-heading text-sm font-bold text-navy-900">Persentase jenis sel darah putih</h3>
      <p className="mt-1 text-xs leading-relaxed text-text-body">
        Angka ini menunjukkan porsi tiap jenis sel dari seluruh sel darah putih.
        Status tiap persentase belum dinilai karena rentang rujukannya tidak terbaca.
      </p>
      <dl className="mt-3 divide-y divide-sky-100">
        {items.map(({ testName, value }) => (
          <div key={testName} className="flex justify-between gap-3 py-2 text-sm">
            <dt>{testName}</dt>
            <dd className="font-semibold tabular-nums text-navy-900">{`${numberFormat.format(value)}%`}</dd>
          </div>
        ))}
      </dl>
    </FrostedGlassCard>
  );
}
