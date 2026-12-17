import { describeFacilitySource } from '@/domain/entities/radar';

/** Penanda asal data faskes agar pasien tahu mana yang resmi dan mana data komunitas. */
export function FacilitySourceBadge({ source }: { source?: string | null }) {
  const info = describeFacilitySource(source);
  const tone = info.verified
    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
    : 'bg-amber-50 text-amber-900 border-amber-200';
  return (
    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${tone}`}>
      {info.label}
    </span>
  );
}
