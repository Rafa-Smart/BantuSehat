import { AlertTriangleIcon, PhoneInTalkIcon } from '@/presentation/components/icons';

export interface RedFlagEmergencyNoticeProps {
  instruction?: string;
}

export function RedFlagEmergencyNotice({ instruction }: RedFlagEmergencyNoticeProps) {
  const message =
    instruction && instruction.trim().length > 0
      ? instruction.trim()
      : 'Segera hubungi ambulans 119 atau menuju IGD terdekat. Jangan menunda pertolongan.';

  return (
    <aside
      aria-label="Peringatan kedaruratan medis"
      className="w-full my-2 p-3.5 sm:p-4 rounded-xl bg-[#FFF1F2] border border-[#F43F5E] text-[#881337] shadow-xs"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <AlertTriangleIcon size={26} className="shrink-0 text-[#E11D48] mt-0.5" />
          <div className="flex flex-col">
            <span className="text-[11px] sm:text-xs font-bold tracking-wider text-[#E11D48] uppercase">
              KEDARURATAN MEDIS TERDETEKSI
            </span>
            <p className="text-xs sm:text-[13px] text-[#1E293B] mt-0.5 leading-snug">
              {message}
            </p>
          </div>
        </div>

        <a
          href="tel:119"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] active:scale-[0.98] text-white text-xs sm:text-sm font-bold transition-all shadow-xs shrink-0 min-h-[44px]"
        >
          <PhoneInTalkIcon size={18} />
          <span>Buka Telepon • 119</span>
        </a>
      </div>
    </aside>
  );
}
