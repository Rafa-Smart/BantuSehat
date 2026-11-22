'use client';

import type { ChatMessage } from '@/domain/entities/chat';
import { getTriageUrgencyDisplayName, formatClinicalCitation } from '@/domain/entities/chat';
import {
  AlarmIcon,
  AlertTriangleIcon,
  BookmarkOutlineIcon,
  CopyIcon,
  HealthAndSafetyIcon,
  StopCircleIcon,
  VolumeUpIcon,
} from '@/presentation/components/icons';
import { ClinicalMarkdownText } from '@/presentation/components/clinical-markdown-text';

export interface ChatMessageBubbleProps {
  message: ChatMessage;
  isSpeaking: boolean;
  onSpeak: (message: ChatMessage) => void;
  onStopSpeak: () => void;
  onCopy: (message: ChatMessage) => void;
  onOpenReminderSuggestion: (title: string, instructions?: string) => void;
}

export function ChatMessageBubble({
  message,
  isSpeaking,
  onSpeak,
  onStopSpeak,
  onCopy,
  onOpenReminderSuggestion,
}: ChatMessageBubbleProps) {
  const isAi = message.sender === 'ai';
  const isEmergency = message.isEmergency;
  const isError = message.isError ?? false;
  const isWelcome = message.id.startsWith('welcome-');

  // Deteksi anjuran obat untuk tombol 1-ketuk pengingat
  const lowerText = message.text.toLowerCase();
  const hasMedHint =
    isAi &&
    !isError &&
    (lowerText.includes('obat') ||
      lowerText.includes('tablet') ||
      lowerText.includes('parasetamol') ||
      lowerText.includes('diminum') ||
      lowerText.includes('kapsul') ||
      lowerText.includes('sirup') ||
      lowerText.includes('dosis'));

  // Ekstrak perkiraan judul obat bila terdeteksi
  const extractMedTitle = (): string => {
    if (lowerText.includes('parasetamol')) return 'Parasetamol 500mg';
    if (lowerText.includes('amoksisilin')) return 'Amoksisilin 500mg';
    if (lowerText.includes('antasida')) return 'Antasida Tablet Kunyah';
    return 'Obat / Terapi Lanjutan';
  };

  const formattedTime = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(message.timestamp);

  const urgencyBadgeStyle = {
    green: 'bg-[#ECFDF5] text-[#059669] border-[#10B981]',
    yellow: 'bg-[#FFFBEB] text-[#D97706] border-[#F59E0B]',
    red: 'bg-[#FFF1F2] text-[#E11D48] border-[#F43F5E]',
    unknown: 'bg-[#F8FAFC] text-[#64748B] border-[#94A3B8]',
  }[message.urgency];

  return (
    <div
      className={`w-full flex my-2 ${isAi ? 'justify-start' : 'justify-end'}`}
      role="article"
      aria-label={`${isAi ? 'Pesan dari Asisten HEALTY' : 'Pesan Anda'}: ${message.text.slice(0, 50)}`}
    >
      <div
        className={`max-w-[88%] sm:max-w-[78%] rounded-2xl p-4 transition-all shadow-xs ${
          isAi
            ? isEmergency
              ? 'bg-[#FFF1F2]/80 border border-[#F43F5E] rounded-bl-sm text-[#1E293B]'
              : isError
              ? 'bg-[#FFFBEB]/70 border border-[#F59E0B] rounded-bl-sm text-[#1E293B]'
              : 'bg-white border border-[#BAE6FD] rounded-bl-sm text-[#1E293B]'
            : 'bg-[#1E293B] border border-[#334155] rounded-br-sm text-white shadow-md'
        }`}
      >
        {isAi && (
          <div className="flex flex-col mb-2">
            <div className="flex items-center gap-1.5">
              {isError ? (
                <AlertTriangleIcon size={16} className="text-[#D97706]" />
              ) : isEmergency ? (
                <AlertTriangleIcon size={16} className="text-[#E11D48]" />
              ) : (
                <HealthAndSafetyIcon size={16} className="text-[#0284C7]" />
              )}
              <span
                className={`text-xs font-bold tracking-wide uppercase ${
                  isError
                    ? 'text-[#D97706]'
                    : isEmergency
                    ? 'text-[#E11D48]'
                    : 'text-[#0284C7]'
                }`}
              >
                {isError
                  ? 'Pesan belum terkirim'
                  : isEmergency
                  ? 'Peringatan darurat'
                  : 'Asisten HEALTY'}
              </span>
            </div>

            {!isWelcome && !isError && (
              <div className="mt-1.5 self-start">
                <span
                  className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${urgencyBadgeStyle}`}
                >
                  {isEmergency ? 'KODE MERAH • DARURAT' : getTriageUrgencyDisplayName(message.urgency)}
                </span>
              </div>
            )}
          </div>
        )}

        <div className="text-xs sm:text-sm leading-relaxed">
          <ClinicalMarkdownText
            content={message.text}
            className={isAi ? 'text-[#1E293B]' : 'text-white'}
          />
        </div>

        {isEmergency && message.emergencyInstruction && (
          <div className="mt-2.5 p-3 rounded-xl bg-[#FFE4E6]/50 border border-[#F43F5E] text-[#881337] text-xs sm:text-[13px] font-semibold leading-relaxed">
            <ClinicalMarkdownText
              content={message.emergencyInstruction}
              className="text-[#881337]"
            />
          </div>
        )}

        {isAi && message.conversationPersisted === false && (
          <p className="mt-2 text-[11px] text-[#94A3B8]">
            Percakapan ini belum tersimpan; riwayat mungkin tidak tersedia setelah layar ditutup.
          </p>
        )}

        {hasMedHint && (
          <div className="mt-3 pt-2 border-t border-[#F1F5F9]">
            <button
              type="button"
              onClick={() => onOpenReminderSuggestion(extractMedTitle())}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] hover:bg-[#E0F2FE] active:scale-[0.98] text-[#0369A1] text-xs font-bold transition-all shadow-2xs cursor-pointer"
            >
              <AlarmIcon size={14} />
              <span>Jadwalkan Pengingat</span>
            </button>
          </div>
        )}

        {message.citations.length > 0 && (
          <div className="mt-3 pt-2 border-t border-[#F1F5F9] flex flex-wrap gap-1.5">
            {message.citations.map((c) => (
              <a
                key={`${c.sourceTitle}-${c.pageNumber}`}
                href={c.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Buka sumber rujukan di browser"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F0F9FF] border border-[#BAE6FD] hover:bg-[#E0F2FE] text-[#0369A1] text-[11px] font-semibold transition-all max-w-full truncate"
              >
                <BookmarkOutlineIcon size={12} className="shrink-0" />
                <span className="truncate">{formatClinicalCitation(c)}</span>
              </a>
            ))}
          </div>
        )}

        <div className="mt-2 flex items-center justify-between gap-2 pt-1">
          {isAi && !isError ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onCopy(message)}
                title="Salin jawaban dan rujukan"
                aria-label="Salin jawaban dan rujukan"
                className="p-1.5 rounded-lg bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#0369A1] border border-[#BAE6FD] transition-colors cursor-pointer"
              >
                <CopyIcon size={14} />
              </button>
              {message.text.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => (isSpeaking ? onStopSpeak() : onSpeak(message))}
                  title={isSpeaking ? 'Hentikan suara' : 'Bacakan jawaban'}
                  aria-label={isSpeaking ? 'Hentikan suara' : 'Bacakan jawaban'}
                  className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                    isSpeaking
                      ? 'bg-[#E11D48] text-white border-[#BE123C]'
                      : 'bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD]'
                  }`}
                >
                  {isSpeaking ? <StopCircleIcon size={14} /> : <VolumeUpIcon size={14} />}
                </button>
              )}
            </div>
          ) : (
            <div />
          )}

          <span
            className={`text-[10px] sm:text-[11px] shrink-0 ${
              isAi ? 'text-[#94A3B8]' : 'text-[#94A3B8]'
            }`}
          >
            {formattedTime}
          </span>
        </div>
      </div>
    </div>
  );
}
