import type { TriageUrgencyLevel } from '@/domain/entities/chat';
import { getTriageUrgencyDisplayName } from '@/domain/entities/chat';
import { AlertTriangleIcon, HealthAndSafetyIcon } from '@/presentation/components/icons';

const URGENCY_BADGE_STYLE: Record<TriageUrgencyLevel, string> = {
  green: 'bg-[#ECFDF5] text-[#059669] border-[#10B981]',
  yellow: 'bg-[#FFFBEB] text-[#D97706] border-[#F59E0B]',
  red: 'bg-[#FFF1F2] text-[#E11D48] border-[#F43F5E]',
  unknown: 'bg-[#F8FAFC] text-[#64748B] border-[#94A3B8]',
};

export interface BubbleHeaderProps {
  isError: boolean;
  isEmergency: boolean;
  isWelcome: boolean;
  urgency: TriageUrgencyLevel;
}

/** Judul pengirim AI: ikon, label status (galat / darurat / biasa), dan badge urgensi triase. */
export function BubbleHeader({ isError, isEmergency, isWelcome, urgency }: BubbleHeaderProps) {
  const urgencyBadgeStyle = URGENCY_BADGE_STYLE[urgency];
  const plain = !isError && !isEmergency;

  // Jawaban biasa tampil polos seperti aplikasi chat modern: pengirim hanya untuk pembaca layar.
  if (plain) {
    return (
      <>
        <span className="sr-only">Asisten BantuSehat</span>
        {!isWelcome && (
          <span
            className={`mb-2 inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${urgencyBadgeStyle}`}
          >
            {getTriageUrgencyDisplayName(urgency)}
          </span>
        )}
      </>
    );
  }

  return (
    <div className="flex flex-col mb-2">
      <div className="flex items-center gap-1.5">
        {isError ? (
          <AlertTriangleIcon size={16} className="text-[#D97706]" />
        ) : isEmergency ? (
          <AlertTriangleIcon size={16} className="text-[#E11D48]" />
        ) : (
          <HealthAndSafetyIcon size={16} className="text-[#226b86]" />
        )}
        <span
          className={`text-xs font-bold tracking-wide uppercase ${
            isError
              ? 'text-[#D97706]'
              : isEmergency
              ? 'text-[#E11D48]'
              : 'text-[#226b86]'
          }`}
        >
          {isError
            ? 'Pesan belum terkirim'
            : isEmergency
            ? 'Peringatan darurat'
            : 'Asisten BantuSehat'}
        </span>
      </div>

      {!isWelcome && !isError && (
        <div className="mt-1.5 self-start">
          <span
            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${urgencyBadgeStyle}`}
          >
            {isEmergency ? 'DARURAT (KODE MERAH)' : getTriageUrgencyDisplayName(urgency)}
          </span>
        </div>
      )}
    </div>
  );
}
