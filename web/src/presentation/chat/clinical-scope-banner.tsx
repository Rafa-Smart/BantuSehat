import { InfoIcon } from '@/presentation/components/icons';

export function ClinicalScopeBanner() {
  return (
    <div
      role="note"
      aria-label="Lingkup layanan klinis"
      className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-[14px] bg-[#e5f3f5] border border-[#d3e9ed] text-[#17495c]"
    >
      <InfoIcon size={19} className="shrink-0 text-[#226b86]" />
      <p className="text-xs sm:text-[13px] font-medium leading-snug text-[#17495c]">
        Asisten memberi informasi awal, bukan diagnosis tenaga medis.
      </p>
    </div>
  );
}
