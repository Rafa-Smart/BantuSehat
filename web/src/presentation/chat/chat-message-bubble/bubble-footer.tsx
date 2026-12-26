'use client';

import type { ChatMessage } from '@/domain/entities/chat';
import { CopyIcon, StopCircleIcon, VolumeUpIcon } from '@/presentation/components/icons';

export interface BubbleFooterProps {
  message: ChatMessage;
  isAi: boolean;
  isError: boolean;
  isSpeaking: boolean;
  formattedTime: string;
  onSpeak: (message: ChatMessage) => void;
  onStopSpeak: () => void;
  onCopy: (message: ChatMessage) => void;
}

/** Baris bawah bubble: salin dan bacakan jawaban AI, serta jam pesan. */
export function BubbleFooter({
  message,
  isAi,
  isError,
  isSpeaking,
  formattedTime,
  onSpeak,
  onStopSpeak,
  onCopy,
}: BubbleFooterProps) {
  return (
    <div className={`flex items-center gap-2 ${isAi ? 'mt-2 justify-between' : 'mt-0.5 justify-end'}`}>
      {isAi && !isError ? (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onCopy(message)}
            title="Salin jawaban dan rujukan"
            aria-label="Salin jawaban dan rujukan"
            className="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] transition-colors cursor-pointer"
          >
            <CopyIcon size={14} />
          </button>
          {message.text.trim().length > 0 && (
            <button
              type="button"
              onClick={() => (isSpeaking ? onStopSpeak() : onSpeak(message))}
              title={isSpeaking ? 'Hentikan suara' : 'Bacakan jawaban'}
              aria-label={isSpeaking ? 'Hentikan suara' : 'Bacakan jawaban'}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                isSpeaking
                  ? 'bg-[#E11D48] text-white'
                  : 'text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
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
  );
}
