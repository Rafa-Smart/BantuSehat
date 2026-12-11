'use client';

import { useRef, useState } from 'react';
import type { ChatMessage } from '@/domain/entities/chat';
import { isSpeechSynthesisSupported, plainTextForCopy, speakText } from './speech-synthesis';

function buildCopyText(msg: ChatMessage): string {
  const sections: string[] = [plainTextForCopy(msg.text)];
  if (msg.emergencyInstruction?.trim()) {
    sections.push(`Instruksi darurat:\n${plainTextForCopy(msg.emergencyInstruction)}`);
  }
  if (msg.citations.length > 0) {
    sections.push(
      `Rujukan:\n${msg.citations
        .map((c) => `• ${c.sourceChapter ? `${c.sourceTitle} (${c.sourceChapter}, Hal. ${c.pageNumber})` : `${c.sourceTitle} (Hal. ${c.pageNumber})`}\n  ${c.sourceUrl}`)
        .join('\n')}`,
    );
  }
  return sections.join('\n\n');
}

/** Output suara (TTS) dan salin pesan. */
export function useChatMessageActions(showToast: (msg: string) => void) {
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const ttsControllerRef = useRef<{ cancel: () => void } | null>(null);

  const handleSpeak = (msg: ChatMessage) => {
    if (!isSpeechSynthesisSupported()) {
      showToast('Mesin suara belum didukung di browser ini.');
      return;
    }

    if (speakingMessageId === msg.id) {
      ttsControllerRef.current?.cancel();
      setSpeakingMessageId(null);
      return;
    }

    ttsControllerRef.current?.cancel();
    setSpeakingMessageId(msg.id);

    const controller = speakText(msg.text, {
      onEnd: () => setSpeakingMessageId(null),
      onError: () => {
        setSpeakingMessageId(null);
        showToast('Jawaban belum bisa dibacakan oleh mesin suara.');
      },
    });

    ttsControllerRef.current = controller;
  };

  const handleStopSpeak = () => {
    ttsControllerRef.current?.cancel();
    setSpeakingMessageId(null);
  };

  const handleCopy = async (msg: ChatMessage) => {
    const copyText = buildCopyText(msg);
    try {
      await navigator.clipboard.writeText(copyText);
      showToast('Jawaban dan rujukan berhasil disalin.');
    } catch {
      showToast('Jawaban belum berhasil disalin. Coba lagi.');
    }
  };

  return { speakingMessageId, handleSpeak, handleStopSpeak, handleCopy };
}
