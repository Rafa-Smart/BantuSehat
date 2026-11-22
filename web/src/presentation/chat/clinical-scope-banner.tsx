import { InfoIcon } from '@/presentation/components/icons';

export function ClinicalScopeBanner() {
  return (
    <div
      role="note"
      aria-label="Lingkup layanan klinis"
      className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-[15px] bg-[#E0F2FE]/90 border border-[#BAE6FD] text-[#0369A1] shadow-xs"
    >
      <InfoIcon size={19} className="shrink-0 text-[#0284C7]" />
      <p className="text-xs sm:text-[13px] font-medium leading-snug text-[#0C4A6E]">
        Asisten memberi informasi awal, bukan diagnosis tenaga medis.
      </p>
    </div>
  );
}
