'use client';

import { type KeyboardEvent, useRef } from 'react';
import { ArrowRightIcon, MicIcon, SpinnerIcon, StopCircleIcon, TuneIcon } from '@/presentation/components/icons';

export interface ChatComposerProps {
  text: string;
  onChangeText: (text: string) => void;
  onSendMessage: () => void;
  onOpenParameters: () => void;
  onToggleVoice: () => void;
  isListening: boolean;
  isLoading: boolean;
  isVoiceSupported: boolean;
}

export function ChatComposer({
  text,
  onChangeText,
  onSendMessage,
  onOpenParameters,
  onToggleVoice,
  isListening,
  isLoading,
  isVoiceSupported,
}: ChatComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSendMessage();
    }
  };

  const isSendDisabled = text.trim().length === 0 || isLoading;

  return (
    <footer
      aria-label="Area penulisan pesan"
      className="w-full p-2.5 sm:p-3 bg-white/95 backdrop-blur-md border border-[#BAE6FD] rounded-2xl sm:rounded-3xl shadow-lg transition-all"
    >
      <div className="flex items-end gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onOpenParameters}
          title="Atur Parameter Klinis (Nyeri & Durasi)"
          aria-label="Atur Parameter Klinis (Nyeri & Durasi)"
          className="p-2 sm:p-2.5 rounded-xl text-[#0284C7] hover:bg-[#F0F9FF] active:scale-95 transition-all shrink-0 cursor-pointer"
        >
          <TuneIcon size={20} />
        </button>

        <div className="flex-1 min-w-0">
          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={(e) => onChangeText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ketik keluhan atau pertanyaan Anda..."
            aria-label="Tulis pesan klinis"
            className="w-full resize-none py-2 px-2.5 text-xs sm:text-sm text-[#0F172A] placeholder:text-[#94A3B8] bg-transparent focus:outline-hidden max-h-32 leading-relaxed"
          />
        </div>

        {isVoiceSupported && (
          <button
            type="button"
            onClick={onToggleVoice}
            title={isListening ? 'Hentikan input suara' : 'Mulai input suara'}
            aria-label={isListening ? 'Hentikan input suara' : 'Input suara'}
            className={`p-2 sm:p-2.5 rounded-xl shrink-0 transition-all cursor-pointer ${
              isListening
                ? 'bg-[#F43F5E] text-white animate-pulse shadow-md shadow-rose-200'
                : 'text-[#0284C7] hover:bg-[#F0F9FF] active:scale-95'
            }`}
          >
            {isListening ? <StopCircleIcon size={20} /> : <MicIcon size={20} />}
          </button>
        )}

        <button
          type="button"
          onClick={onSendMessage}
          disabled={isSendDisabled}
          title="Kirim pesan"
          aria-label="Kirim pesan"
          className="p-2 sm:p-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] active:scale-95 disabled:opacity-35 disabled:hover:bg-[#0284C7] disabled:active:scale-100 text-white transition-all shrink-0 shadow-xs cursor-pointer disabled:cursor-not-allowed"
        >
          {isLoading ? <SpinnerIcon size={18} className="animate-spin" /> : <ArrowRightIcon size={18} />}
        </button>
      </div>
    </footer>
  );
}
