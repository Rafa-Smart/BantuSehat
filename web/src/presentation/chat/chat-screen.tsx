'use client';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import type {
  ChatClarificationAnswer,
  ChatConversationHistory,
  ChatConversationSummary,
  ChatMessage,
  ChatSuggestedAction,
  ChatThinkingStep,
} from '@/domain/entities/chat';
import { createWelcomeChatMessage } from '@/domain/entities/chat';
import {
  buildJourneySummaryText,
  buildScreeningContextForChat,
  type ClinicalJourney,
} from '@/domain/entities/clinical-journey';
import {
  readActiveJourney,
  writeActiveJourney,
} from '@/data/journey/journey-storage';
import { useActiveJourney } from '@/presentation/journey/use-active-journey';
import { scheduleLocalReminder } from '@/data/reminders/local-reminder-store';
import { SosCountdownModal } from '@/presentation/sos/sos-countdown-modal';
import { syncRemindersWithCloud } from '@/data/reminders/reminder-cloud-sync';
import type { IChatRepository } from '@/domain/repositories/chat-repository';
import { ConductClinicalChatUseCase } from '@/domain/usecases/conduct-clinical-chat';
import {
  AlertTriangleIcon,
  DocumentIcon,
  SpinnerIcon,
  TuneIcon,
} from '@/presentation/components/icons';
import { ChatComposer } from './chat-composer';
import { SaveToSoapButton } from '@/presentation/soap/save-to-soap-button';
import { ChatMessageBubble } from './chat-message-bubble';
import { ChatThinkingSteps } from './chat-thinking-steps';
import { ClinicalParametersDialog } from './clinical-parameters-dialog';
import { ClinicalScopeBanner } from './clinical-scope-banner';
import { RedFlagEmergencyNotice } from './red-flag-emergency-notice';
import { ReminderSuggestionDialog, type ReminderData } from './reminder-suggestion-dialog';
import { RadarMedicineDrawer } from './radar-medicine-drawer';
import {
  createSpeechRecognizer,
  isSpeechRecognitionSupported,
  type SpeechRecognizerController,
} from './speech-recognition';
import { isSpeechSynthesisSupported, plainTextForCopy, speakText } from './speech-synthesis';
import { StarterPrompts } from './starter-prompts';
import { ChatRepositoryImpl } from '@/data/chat/chat-repository-impl';
import { consumeScanChatHandoff } from '@/data/scanner/scan-chat-handoff';
import './chat-screen.css';

export function buildJourneyChatPrompt(journey: ClinicalJourney): string {
  const summary = buildJourneySummaryText(journey);
  return `Tolong jelaskan langkah aman berikutnya berdasarkan catatan perjalanan klinis saya:\n${summary}`;
}

export function ChatJourneyAttachBar({
  journey,
  onAttach,
}: {
  journey: ClinicalJourney;
  onAttach: (promptText: string) => void;
}) {
  const title = journey.screening?.moduleTitle ?? 'Perjalanan Klinis';
  return (
    <div
      role="region"
      aria-label="Lampirkan ringkasan perjalanan klinis"
      className="mb-2 rounded-2xl border border-teal-200 bg-teal-50/85 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
    >
      <div className="min-w-0">
        <p className="text-xs font-extrabold text-teal-900 truncate">
          Lampirkan Ringkasan Perjalanan ({title})
        </p>
        <p className="text-[11px] text-text-muted truncate">
          {buildJourneySummaryText(journey)}
        </p>
      </div>
      <button
        type="button"
        onClick={() => onAttach(buildJourneyChatPrompt(journey))}
        className="min-h-11 shrink-0 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer transition-colors"
      >
        Lampirkan ke Chat
      </button>
    </div>
  );
}

const emptySubscribe = () => () => {};
const getVoiceSupportedSnapshot = () => isSpeechRecognitionSupported();
const getVoiceSupportedServerSnapshot = () => false;

export interface ChatScreenProps {
  repository?: IChatRepository;
  initialHistory?: ChatConversationHistory | null;
}

export function ChatScreen({ repository, initialHistory }: ChatScreenProps) {
  const searchParams = useSearchParams();
  const prefill = searchParams?.get('prefill');
  const shouldSendPrefill = searchParams?.get('send') === '1';
  const prefillHandled = useRef(false);
  const autoSendHandled = useRef(false);
  const activeJourney = useActiveJourney();
  const [useJourneyContext, setUseJourneyContext] = useState(true);
  const activeScreeningContext = useJourneyContext
    ? buildScreeningContextForChat(activeJourney)
    : undefined;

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
  const [isCrisisSosOpen, setIsCrisisSosOpen] = useState(false);
  const lastCrisisAutoTriggerRef = useRef<number>(0);

  const [text, setText] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [activeThinkingSteps, setActiveThinkingSteps] = useState<ChatThinkingStep[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [conversationHistory, setConversationHistory] = useState<ChatConversationSummary[]>([]);

  // Parameter klinis
  const [painScale, setPainScale] = useState<number | null>(null);
  const [durationDays, setDurationDays] = useState<number | null>(null);
  const [isParametersOpen, setIsParametersOpen] = useState(false);

  // Dialog pengingat
  const [reminderTitle, setReminderTitle] = useState('');
  const [isReminderOpen, setIsReminderOpen] = useState(false);

  // Drawer Radar In-Context
  const [activeRadarMedicine, setActiveRadarMedicine] = useState<string | null>(null);
  const [isRadarDrawerOpen, setIsRadarDrawerOpen] = useState(false);

  // Sumber rujukan klinis prefill
  const [clinicalReferralSource, setClinicalReferralSource] = useState<string | null>(() => {
    if (!prefill) return null;
    if (prefill.includes('Deteksi Dini')) return 'Rujukan Hasil Deteksi Dini';
    if (prefill.includes('Skrining') || prefill.includes('Kemenkes')) return 'Rujukan Skrining Mandiri Kemenkes';
    if (prefill.includes('LabScan') || prefill.includes('LOINC')) return 'Rujukan Hasil LabScan';
    if (prefill.includes('DermaScan')) return 'Rujukan Foto DermaScan (Kulit)';
    if (prefill.includes('WoundScan')) return 'Rujukan Foto WoundScan (Luka)';
    return 'Rujukan Data Klinis Terlampir';
  });

  useEffect(() => {
    if (prefillHandled.current) return;
    let nextText: string | null = null;
    let nextSource: string | null = null;
    if (prefill) {
      prefillHandled.current = true;
      nextText = prefill;
    } else {
      const handoff = consumeScanChatHandoff();
      if (handoff) {
        prefillHandled.current = true;
        nextText = handoff.prompt;
        nextSource = handoff.referralSource;
      }
    }
    if (!nextText) return;
    const timer = window.setTimeout(() => {
      setText(nextText ?? '');
      if (nextSource) setClinicalReferralSource(nextSource);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [prefill]);

  // Dialog konfirmasi konsultasi baru
  const [isNewConsultationConfirmOpen, setIsNewConsultationConfirmOpen] = useState(false);

  // Feedback toast
  const [feedback, setFeedback] = useState<string | null>(null);

  // Suara STT (Deteksi kemampuan browser reaktif tanpa render bertingkat)
  const isVoiceSupported = useSyncExternalStore(
    emptySubscribe,
    getVoiceSupportedSnapshot,
    getVoiceSupportedServerSnapshot,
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

  // Riwayat dimuat secara lazy HANYA saat pengguna menekan tombol Riwayat.
  const loadConversationList = async () => {
    setIsHistoryOpen(true);
    setIsLoadingHistory(true);
    setHistoryError(null);
    try {
      const list = await useCase.listConversations();
      setConversationHistory(list);
    } catch (error) {
      setHistoryError(error instanceof Error ? error.message : 'Riwayat percakapan belum dapat dimuat.');
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const openConversation = async (id: string) => {
    setIsLoadingHistory(true);
    setHistoryError(null);
    try {
      const history = await useCase.loadConversationById(id);
      if (!history) throw new Error('Percakapan ini tidak memiliki pesan tersimpan.');
      setMessages(history.messages);
      setConsultationId(history.consultationId);
      setHasEmergency(history.isEmergency || history.urgency === 'red');
      setEmergencyInstruction(history.emergencyInstruction);
      setIsHistoryOpen(false);
    } catch (error) {
      setHistoryError(error instanceof Error ? error.message : 'Percakapan ini tidak dapat dimuat.');
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const upsertThinkingStep = (step: ChatThinkingStep) => {
    setActiveThinkingSteps((prev) => {
      const idx = prev.findIndex((item) => item.id === step.id);
      if (idx === -1) return [...prev, step];
      const next = [...prev];
      next[idx] = step;
      return next;
    });
  };

  const sendClinicalQuery = async (
    rawMessage: string,
    overridePainScale?: number | null,
    overrideDurationDays?: number | null,
    options?: {
      mode?: 'standard' | 'deepen';
      deepenRound?: number;
      clarificationAnswers?: readonly ChatClarificationAnswer[];
    },
  ) => {
    const trimmed = rawMessage.trim();
    if (!trimmed || isLoading || isLoadingHistory) return;

    if (isListening) {
      recognizerRef.current?.stop();
      setIsListening(false);
    }

    const effectivePainScale =
      overridePainScale !== undefined
        ? overridePainScale
        : (painScale ?? activeScreeningContext?.knownPainScale ?? null);
    const effectiveDurationDays =
      overrideDurationDays !== undefined
        ? overrideDurationDays
        : (durationDays ?? activeScreeningContext?.knownDurationDays ?? null);

    const userMessage: ChatMessage = {
      id: `u-${messages.length + 1}-${trimmed.length}`,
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
    setActiveThinkingSteps([
      {
        id: 'context',
        label: 'Membaca konteks keluhan & hasil skrining',
        status: 'active',
        detail: 'Menyiapkan data klinis agar tidak mengulang pertanyaan.',
      },
    ]);
    setTimeout(scrollToBottom, 50);

    try {
      const aiReply = await useCase.execute({
        message: trimmed,
        consultationId,
        painScale: effectivePainScale ?? undefined,
        durationDays: effectiveDurationDays ?? undefined,
        screeningContext: activeScreeningContext,
        mode: options?.mode,
        deepenRound: options?.deepenRound,
        clarificationAnswers: options?.clarificationAnswers,
        onThinkingStep: upsertThinkingStep,
      });

      if (aiReply.consultationId) {
        setConsultationId(aiReply.consultationId);
        const currentJourney = readActiveJourney();
        if (currentJourney && currentJourney.chatConsultationId !== aiReply.consultationId) {
          writeActiveJourney({
            ...currentJourney,
            chatConsultationId: aiReply.consultationId,
            updatedAt: new Date().toISOString(),
          });
        }
      }

      if (aiReply.isEmergency || aiReply.urgency === 'red') {
        setHasEmergency(true);
        if (aiReply.emergencyInstruction) {
          setEmergencyInstruction(aiReply.emergencyInstruction);
        }
      }
      if (aiReply.crisisDetected) {
        const now = Date.now();
        if (now - lastCrisisAutoTriggerRef.current >= 15 * 60 * 1000) {
          lastCrisisAutoTriggerRef.current = now;
          setIsCrisisSosOpen(true);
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
        id: `err-${messages.length + 1}`,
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
      setActiveThinkingSteps([]);
      setTimeout(scrollToBottom, 100);
    }
  };

  useEffect(() => {
    if (!shouldSendPrefill || !prefill || autoSendHandled.current) return;
    autoSendHandled.current = true;
    void sendClinicalQuery(prefill);
    // Sending is intentionally one-shot for this screening handoff URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill, shouldSendPrefill]);

  // Kirim pesan
  const handleSendMessage = async () => {
    await sendClinicalQuery(text);
  };

  const handleSuggestedAction = async (action: ChatSuggestedAction) => {
    if (action.kind === 'open_parameters') {
      setIsParametersOpen(true);
      return;
    }

    const nextPain =
      action.patchPainScale !== undefined ? action.patchPainScale : painScale;
    const nextDuration =
      action.patchDurationDays !== undefined ? action.patchDurationDays : durationDays;

    if (action.patchPainScale !== undefined) {
      setPainScale(action.patchPainScale);
    }
    if (action.patchDurationDays !== undefined) {
      setDurationDays(action.patchDurationDays);
    }

    if (action.kind === 'quick_reply' && action.replyText) {
      const isDeepen = action.id === 'deepen_symptoms';
      await sendClinicalQuery(action.replyText, nextPain, nextDuration, {
        mode: isDeepen ? 'deepen' : 'standard',
        deepenRound: isDeepen ? (action.deepenRound ?? 1) : undefined,
      });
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
      scheduleLocalReminder(data);
      void syncRemindersWithCloud();
      showToast(`Pengingat ${data.title} berhasil dijadwalkan.`);
    } catch {
      showToast('Pengingat gagal disimpan di penyimpanan browser.');
    }
  };

  return (
    <div className="chat-workspace w-full flex flex-col min-h-0 h-[calc(100dvh-247px)] md:min-h-[390px] md:h-[calc(100dvh-60px)] max-w-6xl mx-auto">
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

      <header className="chat-hero">
        <div className="chat-hero-copy">
          <span className="chat-hero-eyebrow">RUANG TANYA KESEHATAN</span>
          <h1>Chat AI bersama Bino</h1>
          <p>Ceritakan keluhanmu. Bino memberi panduan awal yang aman.</p>
        </div>
        <Image
          src="/dashboard-clone/67925a58.webp"
          alt="Bino 3D menyapa"
          width={341}
          height={457}
          unoptimized
          className="chat-hero-mascot"
        />
      </header>

      <section className="chat-panel" aria-label="Percakapan dengan Bino">
        {/* Aksi percakapan */}
        <div className="chat-toolbar">
          <div className="chat-toolbar-label">
            <span className="chat-toolbar-dot" aria-hidden="true" />
            <span>{consultationId ? 'Percakapan aktif' : 'Percakapan baru'}</span>
          </div>
          <div className="chat-toolbar-actions">
            <button
              type="button"
              onClick={loadConversationList}
              disabled={isLoading || isLoadingHistory}
              className="chat-toolbar-button"
            >
              Riwayat
            </button>
            <SaveToSoapButton
              sources={{ consultation_id: consultationId ?? undefined }}
              disabled={!consultationId}
              label="Simpan ke SOAP"
              className="chat-toolbar-soap !min-h-10 !rounded-xl !bg-[#0b4057] !px-3 !py-2 !text-xs !font-bold hover:!bg-[#14566f]"
            />
            <button
              type="button"
              onClick={() => setIsParametersOpen(true)}
              title="Atur Parameter Klinis (Nyeri & Durasi)"
              aria-label="Atur Parameter Klinis (Nyeri & Durasi)"
              className="chat-toolbar-button chat-toolbar-icon"
            >
              <TuneIcon size={18} />
            </button>
            <button
              type="button"
              onClick={() => setIsNewConsultationConfirmOpen(true)}
              disabled={isLoading || isLoadingHistory}
              aria-label="Mulai konsultasi baru"
              className="chat-toolbar-button"
            >
              <span className="sm:hidden">Baru</span>
              <span className="hidden sm:inline">Konsultasi baru</span>
            </button>
          </div>
        </div>

        {isHistoryOpen && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/45 p-4" role="presentation">
            <section role="dialog" aria-modal="true" aria-labelledby="chat-history-title" className="w-full max-w-lg max-h-[80dvh] overflow-hidden rounded-[24px] bg-[#f8fbfc] shadow-[0_24px_70px_rgba(11,64,87,0.22)]">
              <div className="flex items-center justify-between border-b border-[#dcebf0] p-5">
                <div><h2 id="chat-history-title" className="font-bold text-[#153746]">Riwayat chat</h2><p className="text-xs text-[#57717d]">Percakapan tersimpan di akun Anda</p></div>
                <button type="button" onClick={() => setIsHistoryOpen(false)} className="rounded-xl px-3 py-2 text-sm font-semibold text-[#17495c] hover:bg-[#eaf5f7]">Tutup</button>
              </div>
              <div className="max-h-[65dvh] space-y-2 overflow-y-auto p-4">
                {isLoadingHistory ? <LoadingSkeleton variant="list" label="Memuat riwayat chat" /> : historyError ? <p role="alert" className="py-8 text-center text-sm text-rose-700">{historyError}</p> : conversationHistory.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">Belum ada percakapan tersimpan.</p> : conversationHistory.map((item) => (
                  <button key={item.consultationId} type="button" onClick={() => void openConversation(item.consultationId)} className="w-full rounded-2xl border border-[#dcebf0] bg-white p-3 text-left transition-colors hover:border-[#a9d5df] hover:bg-[#eaf5f7]">
                    <span className="block truncate text-sm font-semibold text-[#153746]">{item.title || 'Konsultasi kesehatan'}</span>
                    <span className="mt-1 block text-xs text-[#57717d]">{new Date(item.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })} · {new Date(item.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* Area Pesan Scrollable */}
        <div className="chat-timeline min-h-0 min-w-0 flex-1 overflow-y-auto space-y-2">
          <ClinicalScopeBanner />

          {/* Loading Riwayat */}
          {isLoadingHistory && !isHistoryOpen && (
            <LoadingSkeleton variant="list" count={2} label="Memuat riwayat percakapan" />
          )}

          {/* Error Riwayat */}
          {historyError && !isHistoryOpen && (
            <div className="w-full flex items-center justify-between p-3 rounded-xl bg-[#FFFBEB] border border-[#F59E0B] text-xs text-[#92400E]">
              <div className="flex items-center gap-2">
                <AlertTriangleIcon size={18} className="text-[#D97706] shrink-0" />
                <span>{historyError}</span>
              </div>
              <button
                type="button"
                onClick={loadConversationList}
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

          {/* Lampirkan Ringkasan Perjalanan Aktif (Fase 2) */}
          {activeJourney &&
            (activeJourney.screening || activeJourney.scans.length > 0) &&
            !prefill &&
            text.trim().length === 0 && (
              <ChatJourneyAttachBar
                journey={activeJourney}
                onAttach={(promptText) => {
                  setText(promptText);
                  setClinicalReferralSource('Konteks Perjalanan Klinis Aktif');
                }}
              />
            )}

          {/* Contoh Pertanyaan jika baru ada pesan selamat datang */}
          {messages.length === 1 && !isLoadingHistory && (
            <StarterPrompts onSelectPrompt={(p) => setText(p)} />
          )}

          {/* Daftar Gelembung Pesan */}
          {(() => {
            const latestAiMessageId = [...messages]
              .reverse()
              .find((m) => m.sender === 'ai' && !m.isError)?.id;

            return messages.map((msg) => (
              <ChatMessageBubble
                key={msg.id}
                message={msg}
                isLatestAiMessage={msg.id === latestAiMessageId}
                isSending={isLoading}
                isSpeaking={speakingMessageId === msg.id}
                onSpeak={handleSpeak}
                onStopSpeak={handleStopSpeak}
                onCopy={handleCopy}
                onOpenReminderSuggestion={(title) => {
                  setReminderTitle(title);
                  setIsReminderOpen(true);
                }}
                onOpenRadar={(medTitle) => {
                  setActiveRadarMedicine(medTitle);
                  setIsRadarDrawerOpen(true);
                }}
                onSuggestedAction={handleSuggestedAction}
                onCompleteFollowUpWizard={async (summaryText, patches, entries) => {
                  const nextPain =
                    patches.painScale !== undefined ? patches.painScale : painScale;
                  const nextDuration =
                    patches.durationDays !== undefined ? patches.durationDays : durationDays;
                  if (patches.painScale !== undefined) setPainScale(patches.painScale);
                  if (patches.durationDays !== undefined) setDurationDays(patches.durationDays);
                  await sendClinicalQuery(summaryText, nextPain, nextDuration, {
                    clarificationAnswers: entries?.map((e) => ({
                      questionId: e.questionId,
                      question: e.question,
                      answer: e.answer,
                    })),
                  });
                }}
              />
            ));
          })()}

          {/* Progres Tahapan Berpikir AI (ala aplikasi chat modern, bisa di-expand) */}
          {isLoading && (
            <div className="flex justify-start my-2">
              <div className="w-full max-w-[88%] sm:max-w-[78%] rounded-2xl rounded-bl-sm bg-white border border-[#BAE6FD] p-3.5 shadow-xs">
                <ChatThinkingSteps steps={activeThinkingSteps} isStreaming={true} />
                <div className="flex items-center gap-2 text-[11px] text-[#64748B]">
                  <SpinnerIcon size={13} className="text-[#0284C7]" />
                  <span>Menyusun panduan klinis yang aman untuk Anda…</span>
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Pill Konteks Skrining Aktif (Otomatis terbaca AI) */}
        {activeScreeningContext && (
          <div
            role="status"
            aria-label="Konteks skrining terhubung ke AI"
            className="mb-2 flex items-center justify-between gap-2 rounded-2xl bg-teal-50 border border-teal-200 px-4 py-2 text-xs text-teal-900 shadow-2xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="h-2 w-2 rounded-full bg-teal-600 shrink-0" />
              <span className="font-bold truncate">
                Konteks Aktif: {activeScreeningContext.moduleTitle}
              </span>
              <span className="hidden sm:inline text-teal-800/80 text-[11px]">
                • Jawaban skrining otomatis dibaca AI
              </span>
            </div>
            <button
              type="button"
              onClick={() => setUseJourneyContext(false)}
              className="text-xs font-semibold text-teal-800 hover:text-teal-950 hover:underline shrink-0 cursor-pointer"
            >
              Lepas Konteks
            </button>
          </div>
        )}

        {/* Chip Atribusi Rujukan Klinis (Zero-Retype) */}
        {clinicalReferralSource && text.trim().length > 0 && (
          <div className="mb-2 flex items-center justify-between gap-2 rounded-2xl bg-sky-50 border border-sky-200 px-4 py-2 text-xs text-sky-900 shadow-2xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-base shrink-0">📋</span>
              <span className="font-bold truncate">
                {clinicalReferralSource}
              </span>
              <span className="hidden sm:inline text-sky-700/80 text-[11px]">
                • Draf keluhan terstruktur siap dikirim
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setText('');
                setClinicalReferralSource(null);
              }}
              className="text-xs font-semibold text-sky-700 hover:text-sky-900 hover:underline shrink-0 cursor-pointer"
            >
              Bersihkan
            </button>
          </div>
        )}

        {/* Composer Input Area */}
        <div className="chat-composer-wrap">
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
      </section>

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

      {/* Drawer Radar In-Context */}
      <RadarMedicineDrawer
        isOpen={isRadarDrawerOpen}
        medicineName={activeRadarMedicine}
        onClose={() => setIsRadarDrawerOpen(false)}
        onSetReminder={(title) => {
          setReminderTitle(title);
          setIsReminderOpen(true);
        }}
      />

      {/* Dialog Konfirmasi Konsultasi Baru */}
      {isNewConsultationConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs transition-opacity"
        >
          <div className="w-full max-w-sm bg-white rounded-[24px] border border-[#dcebf0] p-5 shadow-[0_24px_70px_rgba(11,64,87,0.22)]">
            <h3 className="text-base font-bold text-[#153746]">Mulai konsultasi baru?</h3>
            <p className="text-xs text-[#57717d] mt-1.5 leading-relaxed">
              Percakapan ini tetap tersimpan. Keluhan baru dimulai dengan konteks yang terpisah.
            </p>
            <div className="flex items-center justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setIsNewConsultationConfirmOpen(false)}
                className="px-3 py-2 rounded-xl text-xs font-semibold text-[#57717d] hover:bg-[#eaf5f7] cursor-pointer"
              >
                Lanjutkan percakapan
              </button>
              <button
                type="button"
                onClick={handleConfirmNewConsultation}
                className="px-4 py-2 rounded-xl bg-[#0b4057] hover:bg-[#14566f] text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                Konsultasi baru
              </button>
            </div>
          </div>
        </div>
      )}
      <SosCountdownModal
        open={isCrisisSosOpen}
        triggerSource="crisis_chat"
        onClose={() => setIsCrisisSosOpen(false)}
      />
    </div>
  );
}
