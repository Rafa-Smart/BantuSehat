'use client';

import Link from 'next/link';
import type { ChatMessage, ChatSuggestedAction } from '@/domain/entities/chat';
import { getTriageUrgencyDisplayName, formatClinicalCitation } from '@/domain/entities/chat';
import {
  AlarmIcon,
  AlertTriangleIcon,
  BookmarkOutlineIcon,
  CopyIcon,
  HealthAndSafetyIcon,
  NearMeIcon,
  StopCircleIcon,
  VolumeUpIcon,
} from '@/presentation/components/icons';
import { ClinicalMarkdownText } from '@/presentation/components/clinical-markdown-text';
import { ChatFollowUpWizard, type FollowUpAnswerEntry } from './chat-follow-up-wizard';
import { ChatThinkingSteps } from './chat-thinking-steps';

export interface ChatMessageBubbleProps {
  message: ChatMessage;
  isLatestAiMessage?: boolean;
  isSending?: boolean;
  isSpeaking: boolean;
  onSpeak: (message: ChatMessage) => void;
  onStopSpeak: () => void;
  onCopy: (message: ChatMessage) => void;
  onOpenReminderSuggestion: (title: string, instructions?: string) => void;
  onOpenRadar?: (medicineName: string) => void;
  onSuggestedAction?: (action: ChatSuggestedAction) => void;
  onCompleteFollowUpWizard?: (
    summaryText: string,
    patches: { durationDays?: number; painScale?: number },
    entries?: readonly FollowUpAnswerEntry[],
  ) => void;
}

export function ChatMessageBubble({
  message,
  isLatestAiMessage = false,
  isSending = false,
  isSpeaking,
  onSpeak,
  onStopSpeak,
  onCopy,
  onOpenReminderSuggestion,
  onOpenRadar,
  onSuggestedAction,
  onCompleteFollowUpWizard,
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
      className={`w-full flex my-3 ${isAi ? 'justify-start' : 'justify-end'}`}
      role="article"
      aria-label={`${isAi ? 'Pesan dari Asisten BantuSehat' : 'Pesan Anda'}: ${message.text.slice(0, 50)}`}
    >
      <div
        className={`max-w-[92%] sm:max-w-[76%] rounded-[20px] p-4 transition-all shadow-[0_5px_18px_rgba(27,83,101,0.06)] ${
          isAi
            ? isEmergency
              ? 'bg-[#FFF1F2]/80 border border-[#F43F5E] rounded-bl-sm text-[#1E293B]'
              : isError
              ? 'bg-[#FFFBEB]/70 border border-[#F59E0B] rounded-bl-sm text-[#1E293B]'
              : 'bg-white border border-[#dcebf0] rounded-bl-md text-[#1E293B]'
            : 'bg-[#0b4057] border border-[#0b4057] rounded-br-md text-white shadow-[0_7px_20px_rgba(11,64,87,0.16)]'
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
                  {isEmergency ? 'KODE MERAH • DARURAT' : getTriageUrgencyDisplayName(message.urgency)}
                </span>
              </div>
            )}
          </div>
        )}

        {isAi && !isError && message.thinkingSteps && message.thinkingSteps.length > 0 && (
          <ChatThinkingSteps steps={message.thinkingSteps} isStreaming={false} />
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

        {isAi &&
          !isError &&
          isLatestAiMessage &&
          message.followUpQuestions &&
          message.followUpQuestions.length > 0 && (
            <ChatFollowUpWizard
              questions={message.followUpQuestions}
              disabled={isSending}
              onComplete={(summaryText, patches, entries) =>
                onCompleteFollowUpWizard?.(summaryText, patches, entries)
              }
            />
          )}

        {isAi && !isError && message.suggestedActions && message.suggestedActions.length > 0 && (
          <div
            className="mt-3 pt-2.5 border-t border-[#E2E8F0]/70 flex flex-wrap items-center gap-2"
            aria-label="Pilihan dan langkah lanjutan"
          >
            {message.suggestedActions.map((action) => {
              const toneClass =
                action.tone === 'danger'
                  ? 'bg-[#E11D48] hover:bg-[#BE123C] text-white border-[#BE123C]'
                  : action.tone === 'primary'
                  ? 'bg-[#0284C7] hover:bg-[#0369A1] text-white border-[#0284C7]'
                  : 'bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD]';

              if (action.kind === 'navigate' && action.href) {
                return (
                  <Link
                    key={action.id}
                    href={action.href}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all active:scale-[0.98] shadow-2xs ${toneClass}`}
                  >
                    <span>{action.label}</span>
                  </Link>
                );
              }

              if (action.kind === 'emergency_call' && action.href) {
                return (
                  <a
                    key={action.id}
                    href={action.href}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all active:scale-[0.98] shadow-2xs ${toneClass}`}
                  >
                    <span>{action.label}</span>
                  </a>
                );
              }

              const isQuickReplyDisabled = action.kind === 'quick_reply' && !isLatestAiMessage;
              if (isQuickReplyDisabled) {
                return null;
              }

              return (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => onSuggestedAction?.(action)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all active:scale-[0.98] shadow-2xs cursor-pointer ${toneClass}`}
                >
                  <span>{action.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {hasMedHint && (
          <div className="mt-3 pt-2.5 border-t border-[#E2E8F0]/70 flex flex-col gap-2">
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <span className="text-base">💊</span>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-bold text-[#0F172A] truncate">
                  {extractMedTitle()}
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
                  onClick={() => onOpenRadar(extractMedTitle())}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] hover:bg-[#E0F2FE] active:scale-[0.98] text-[#0369A1] text-xs font-bold transition-all shadow-2xs cursor-pointer"
                >
                  <NearMeIcon size={14} />
                  <span>Cari di Radar Apotek</span>
                </button>
              ) : (
                <Link
                  href={`/app/radar?query=${encodeURIComponent(extractMedTitle())}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] hover:bg-[#E0F2FE] active:scale-[0.98] text-[#0369A1] text-xs font-bold transition-all shadow-2xs cursor-pointer"
                >
                  <NearMeIcon size={14} />
                  <span>Cari di Radar Apotek</span>
                </Link>
              )}
              <button
                type="button"
                onClick={() => onOpenReminderSuggestion(extractMedTitle(), 'Sesuai anjuran konsultasi kesehatan')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] active:scale-[0.98] text-white text-xs font-bold transition-all shadow-2xs cursor-pointer"
              >
                <AlarmIcon size={14} />
                <span>Pasang Alarm Obat</span>
              </button>
            </div>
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
