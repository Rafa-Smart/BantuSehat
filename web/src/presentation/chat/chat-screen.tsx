'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { ChatConversationHistory, ChatMessage } from '@/domain/entities/chat';
import { createWelcomeChatMessage } from '@/domain/entities/chat';
import type { IChatRepository } from '@/domain/repositories/chat-repository';
import { ConductClinicalChatUseCase } from '@/domain/usecases/conduct-clinical-chat';
import { AlertTriangleIcon, SpinnerIcon, TuneIcon } from '@/presentation/components/icons';
import { ChatComposer } from './chat-composer';
import { ChatMessageBubble } from './chat-message-bubble';
import { ClinicalParametersDialog } from './clinical-parameters-dialog';
import { ClinicalScopeBanner } from './clinical-scope-banner';
import { RedFlagEmergencyNotice } from './red-flag-emergency-notice';
import { ReminderSuggestionDialog, type ReminderData } from './reminder-suggestion-dialog';
import {
  createSpeechRecognizer,
  isSpeechRecognitionSupported,
  type SpeechRecognizerController,
} from './speech-recognition';
import { isSpeechSynthesisSupported, plainTextForCopy, speakText } from './speech-synthesis';
import { StarterPrompts } from './starter-prompts';
import { ChatRepositoryImpl } from '@/data/chat/chat-repository-impl';

const emptySubscribe = () => () => {};

export interface ChatScreenProps {
  repository?: IChatRepository;
  initialHistory?: ChatConversationHistory | null;
}

export function ChatScreen({ repository, initialHistory }: ChatScreenProps) {
  const [useCase] = useState(
    () => new ConductClinicalChatUseCase(repository ?? new ChatRepositoryImpl()),
  );

  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    if (initialHistory && initialHistory.messages.length > 0) {
      return initialHistory.messages;
    }
    return [createWelcomeChatMessage()];
  });

  const [consultationId, setConsultationId] = useState<string | undefined>(
    initialHistory?.consultationId,
  );
  const [hasEmergency, setHasEmergency] = useState<boolean>(
    Boolean(initialHistory?.isEmergency || initialHistory?.urgency === 'red'),
  );
  const [emergencyInstruction, setEmergencyInstruction] = useState<string | undefined>(
    initialHistory?.emergencyInstruction,
  );

  const [text, setText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  // Parameter klinis
  const [painScale, setPainScale] = useState<number | null>(null);
  const [durationDays, setDurationDays] = useState<number | null>(null);
  const [isParametersOpen, setIsParametersOpen] = useState(false);

  // Dialog pengingat
  const [reminderTitle, setReminderTitle] = useState('');
  const [isReminderOpen, setIsReminderOpen] = useState(false);

  // Dialog konfirmasi konsultasi baru
  const [isNewConsultationConfirmOpen, setIsNewConsultationConfirmOpen] = useState(false);

  // Feedback toast
  const [feedback, setFeedback] = useState<string | null>(null);

  // Suara STT (Deteksi kemampuan browser reaktif tanpa render bertingkat)
  const isVoiceSupported = useSyncExternalStore(
    emptySubscribe,
    () => isSpeechRecognitionSupported(),
    () => false,
  );
  const [isListening, setIsListening] = useState(false);
  const recognizerRef = useRef<SpeechRecognizerController | null>(null);

  // Suara TTS
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const ttsControllerRef = useRef<{ cancel: () => void } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => {
      setFeedback(null);
    }, 3500);
  };

  // Muat riwayat bila belum dioper via initialHistory
  const reloadHistory = async () => {
    setIsLoadingHistory(true);
    setHistoryError(null);
    try {
      const history = await useCase.loadLatestHistory();
      if (history && history.messages.length > 0) {
        setMessages(history.messages);
        setConsultationId(history.consultationId);
        if (history.isEmergency || history.urgency === 'red') {
          setHasEmergency(true);
          setEmergencyInstruction(history.emergencyInstruction);
        }
      }
    } catch {
      setHistoryError('Riwayat percakapan belum dapat dimuat saat ini.');
    } finally {
      setIsLoadingHistory(false);
    }
  };

  // Kirim pesan
  const handleSendMessage = async () => {
    const trimmed = text.trim();
    if (!trimmed || isLoading || isLoadingHistory) return;

    if (isListening) {
      recognizerRef.current?.stop();
      setIsListening(false);
    }

    const userMessage: ChatMessage = {
      id: `u-${Date.now()}`,
      consultationId,
      sender: 'user',
      text: trimmed,
      timestamp: new Date(),
      urgency: 'unknown',
      isEmergency: false,
      citations: [],
    };

    setMessages((prev) => [...prev, userMessage]);
    setText('');
    setIsLoading(true);
    setTimeout(scrollToBottom, 50);

    try {
      const aiReply = await useCase.execute({
        message: trimmed,
        consultationId,
        painScale: painScale ?? undefined,
        durationDays: durationDays ?? undefined,
      });

      if (aiReply.consultationId) {
        setConsultationId(aiReply.consultationId);
      }

      if (aiReply.isEmergency || aiReply.urgency === 'red') {
        setHasEmergency(true);
        if (aiReply.emergencyInstruction) {
          setEmergencyInstruction(aiReply.emergencyInstruction);
        }
      }

      setMessages((prev) => [...prev, aiReply]);
    } catch (err) {
      const rawMsg =
        err instanceof Error && err.message
          ? err.message
          : 'Pesan belum terkirim. Terjadi gangguan pada koneksi atau server.';
      const isConsent =
        rawMsg.toLowerCase().includes('persetujuan') ||
        rawMsg.toLowerCase().includes('privasi') ||
        rawMsg.toLowerCase().includes('403') ||
        rawMsg.toLowerCase().includes('forbidden');

      const errorMessage: ChatMessage = {
        id: `err-${Date.now()}`,
        consultationId,
        sender: 'ai',
        text: isConsent
          ? 'Persetujuan privasi aktif diperlukan sebelum fitur kesehatan digunakan. Silakan buka halaman /consent untuk menyetujui pemrosesan data medis.'
          : rawMsg,
        timestamp: new Date(),
        urgency: 'unknown',
        isEmergency: false,
        isError: true,
        citations: [],
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
      setTimeout(scrollToBottom, 100);
    }
  };

  // Input Suara (STT)
  const handleToggleVoice = () => {
    if (isListening) {
      recognizerRef.current?.stop();
      setIsListening(false);
      return;
    }

    if (!isVoiceSupported) {
      showToast('Browser ini belum mendukung pengenalan suara.');
      return;
    }

    const recognizer = createSpeechRecognizer({
      onResult: (transcript, isFinal) => {
        setText((prev) => {
          const prefix = prev.trim().length > 0 ? `${prev.trim()} ` : '';
          return `${prefix}${transcript}`;
        });
        if (isFinal) {
          setIsListening(false);
        }
      },
      onError: (errMsg) => {
        setIsListening(false);
        showToast(errMsg);
      },
      onEnd: () => {
        setIsListening(false);
      },
    });

    recognizerRef.current = recognizer;
    setIsListening(true);
    recognizer.start();
  };

  // Output Suara (TTS)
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

  // Salin Pesan
  const handleCopy = async (msg: ChatMessage) => {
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

    try {
      await navigator.clipboard.writeText(sections.join('\n\n'));
      showToast('Jawaban dan rujukan berhasil disalin.');
    } catch {
      showToast('Jawaban belum berhasil disalin. Coba lagi.');
    }
  };

  // Mulai Konsultasi Baru
  const handleConfirmNewConsultation = () => {
    handleStopSpeak();
    if (isListening) {
      recognizerRef.current?.stop();
      setIsListening(false);
    }
    setMessages([createWelcomeChatMessage()]);
    setConsultationId(undefined);
    setHasEmergency(false);
    setEmergencyInstruction(undefined);
    setPainScale(null);
    setDurationDays(null);
    setText('');
    setIsNewConsultationConfirmOpen(false);
    showToast('Konsultasi baru telah dimulai.');
  };

  // Simpan Pengingat Obat
  const handleSaveReminder = (data: ReminderData) => {
    try {
      const existing = localStorage.getItem('healty_local_reminders');
      const list = existing ? (JSON.parse(existing) as unknown[]) : [];
      list.push({
        id: `rem-${Date.now()}`,
        ...data,
        createdAt: new Date().toISOString(),
      });
      localStorage.setItem('healty_local_reminders', JSON.stringify(list));

      // Sinkronisasi dengan penyimpanan healty_reminders_v1 untuk Beranda & /app/pengingat
      const existingV1 = localStorage.getItem('healty_reminders_v1');
      const listV1 = existingV1 ? (JSON.parse(existingV1) as unknown[]) : [];
      listV1.push({
        id: `rem-${Date.now()}`,
        title: data.title,
        type: data.type,
        times: data.times && data.times.length > 0 ? data.times : ['08:00'],
        startDate: data.startDate || new Date().toISOString().slice(0, 10),
        endDate: data.endDate,
        instructions: data.instructions,
        enabled: true,
        createdAtIso: new Date().toISOString(),
      });
      localStorage.setItem('healty_reminders_v1', JSON.stringify(listV1));

      showToast(`Pengingat ${data.title} berhasil dijadwalkan.`);
    } catch {
      showToast('Pengingat gagal disimpan di penyimpanan browser.');
    }
  };

  return (
    <div className="w-full flex flex-col h-[calc(100vh-100px)] max-w-4xl mx-auto px-3 sm:px-4">
      {/* Toast Feedback */}
      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-[#1E293B] text-white text-xs sm:text-sm font-semibold shadow-xl animate-in fade-in slide-in-from-top duration-200"
        >
          {feedback}
        </div>
      )}

      {/* Area Chat Header */}
      <div className="flex items-center justify-between py-2 border-b border-[#F1F5F9]">
        <div>
          <span className="text-[11px] font-bold text-[#0284C7] uppercase tracking-wider block">
            ASISTEN KESEHATAN
          </span>
          <h1 className="text-base sm:text-lg font-extrabold text-[#1E293B] flex items-center gap-1.5">
            <span>Chat AI</span>
            <span className="text-[#0284C7] font-bold">✳</span>
          </h1>
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => setIsParametersOpen(true)}
            title="Atur Parameter Klinis (Nyeri & Durasi)"
            className="p-2 rounded-xl text-[#0284C7] hover:bg-[#F0F9FF] border border-[#BAE6FD] transition-colors cursor-pointer"
          >
            <TuneIcon size={18} />
          </button>
          <button
            type="button"
            onClick={() => setIsNewConsultationConfirmOpen(true)}
            disabled={isLoading || isLoadingHistory}
            className="px-3 py-1.5 rounded-xl border border-[#CBD5E1] text-[#0369A1] hover:bg-[#F0F9FF] text-xs font-bold transition-colors cursor-pointer disabled:opacity-40"
          >
            Konsultasi baru
          </button>
        </div>
      </div>

      {/* Area Pesan Scrollable */}
      <div className="flex-1 overflow-y-auto py-3 space-y-2">
        <ClinicalScopeBanner />

        {/* Loading Riwayat */}
        {isLoadingHistory && (
          <div className="w-full flex items-center justify-center gap-2 py-3 text-xs text-[#0284C7]">
            <SpinnerIcon size={18} className="animate-spin" />
            <span>Memuat riwayat percakapan...</span>
          </div>
        )}

        {/* Error Riwayat */}
        {historyError && (
          <div className="w-full flex items-center justify-between p-3 rounded-xl bg-[#FFFBEB] border border-[#F59E0B] text-xs text-[#92400E]">
            <div className="flex items-center gap-2">
              <AlertTriangleIcon size={18} className="text-[#D97706] shrink-0" />
              <span>{historyError}</span>
            </div>
            <button
              type="button"
              onClick={reloadHistory}
              className="font-bold underline hover:text-[#B45309] cursor-pointer"
            >
              Coba lagi
            </button>
          </div>
        )}

        {/* Banner Kedaruratan Red-Flag */}
        {hasEmergency && (
          <RedFlagEmergencyNotice instruction={emergencyInstruction} />
        )}

        {/* Contoh Pertanyaan jika baru ada pesan selamat datang */}
        {messages.length === 1 && !isLoadingHistory && (
          <StarterPrompts onSelectPrompt={(p) => setText(p)} />
        )}

        {/* Daftar Gelembung Pesan */}
        {messages.map((msg) => (
          <ChatMessageBubble
            key={msg.id}
            message={msg}
            isSpeaking={speakingMessageId === msg.id}
            onSpeak={handleSpeak}
            onStopSpeak={handleStopSpeak}
            onCopy={handleCopy}
            onOpenReminderSuggestion={(title) => {
              setReminderTitle(title);
              setIsReminderOpen(true);
            }}
          />
        ))}

        {/* Indikator Mengetik AI */}
        {isLoading && (
          <div className="flex justify-start my-2">
            <div className="flex items-center gap-2 px-4 py-3 rounded-2xl rounded-bl-sm bg-white border border-[#BAE6FD] text-[#0284C7] shadow-xs">
              <SpinnerIcon size={16} className="animate-spin" />
              <span className="text-xs font-semibold text-[#0369A1]">
                Asisten HEALTY sedang menganalisis gejala Anda...
              </span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Composer Input Area */}
      <div className="py-2">
        <ChatComposer
          text={text}
          onChangeText={setText}
          onSendMessage={handleSendMessage}
          onOpenParameters={() => setIsParametersOpen(true)}
          onToggleVoice={handleToggleVoice}
          isListening={isListening}
          isLoading={isLoading}
          isVoiceSupported={isVoiceSupported}
        />
      </div>

      {/* Dialog Parameter Klinis */}
      <ClinicalParametersDialog
        isOpen={isParametersOpen}
        painScale={painScale}
        durationDays={durationDays}
        onPainScaleChange={setPainScale}
        onDurationDaysChange={setDurationDays}
        onClose={() => setIsParametersOpen(false)}
      />

      {/* Dialog Saran Pengingat Obat */}
      <ReminderSuggestionDialog
        isOpen={isReminderOpen}
        title={reminderTitle}
        onClose={() => setIsReminderOpen(false)}
        onSave={handleSaveReminder}
      />

      {/* Dialog Konfirmasi Konsultasi Baru */}
      {isNewConsultationConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs transition-opacity"
        >
          <div className="w-full max-w-sm bg-white rounded-3xl border border-[#BAE6FD] p-5 shadow-2xl">
            <h3 className="text-base font-bold text-[#1E293B]">Mulai konsultasi baru?</h3>
            <p className="text-xs text-[#64748B] mt-1.5 leading-relaxed">
              Percakapan ini tetap tersimpan. Keluhan baru dimulai dengan konteks yang terpisah.
            </p>
            <div className="flex items-center justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setIsNewConsultationConfirmOpen(false)}
                className="px-3 py-2 rounded-xl text-xs font-semibold text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
              >
                Lanjutkan percakapan
              </button>
              <button
                type="button"
                onClick={handleConfirmNewConsultation}
                className="px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                Konsultasi baru
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
