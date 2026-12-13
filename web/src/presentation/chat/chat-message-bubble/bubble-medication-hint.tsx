'use client';

import Link from 'next/link';
import { AlarmIcon, NearMeIcon } from '@/presentation/components/icons';

export interface BubbleMedicationHintProps {
  medicationTitle: string;
  onOpenRadar?: (medicineName: string) => void;
  onOpenReminderSuggestion: (title: string, instructions?: string) => void;
}

/** Kartu obat terdeteksi dengan tombol Radar Apotek dan Pasang Alarm Obat. */
export function BubbleMedicationHint({
  medicationTitle,
  onOpenRadar,
  onOpenReminderSuggestion,
}: BubbleMedicationHintProps) {
  return (
    <div className="mt-3 pt-2.5 border-t border-[#E2E8F0]/70 flex flex-col gap-2">
      <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
        <span className="text-base">💊</span>
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-bold text-[#0F172A] truncate">
            {medicationTitle}
          </p>
          <p className="text-[10px] text-[#64748B]">
            Terindikasi dalam anjuran terapi klinis
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {onOpenRadar ? (
          <button
            type="button"
            onClick={() => onOpenRadar(medicationTitle)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] hover:bg-[#E0F2FE] active:scale-[0.98] text-[#0369A1] text-xs font-bold transition-all shadow-2xs cursor-pointer"
          >
            <NearMeIcon size={14} />
            <span>Cari di Radar Apotek</span>
          </button>
        ) : (
          <Link
            href={`/app/radar?query=${encodeURIComponent(medicationTitle)}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] hover:bg-[#E0F2FE] active:scale-[0.98] text-[#0369A1] text-xs font-bold transition-all shadow-2xs cursor-pointer"
          >
            <NearMeIcon size={14} />
            <span>Cari di Radar Apotek</span>
          </Link>
        )}
        <button
          type="button"
          onClick={() => onOpenReminderSuggestion(medicationTitle, 'Sesuai anjuran konsultasi kesehatan')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] active:scale-[0.98] text-white text-xs font-bold transition-all shadow-2xs cursor-pointer"
        >
          <AlarmIcon size={14} />
          <span>Pasang Alarm Obat</span>
        </button>
      </div>
    </div>
  );
}
