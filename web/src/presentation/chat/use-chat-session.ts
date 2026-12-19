'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import type { ChatConversationHistory, ChatSuggestedAction } from '@/domain/entities/chat';
import { createWelcomeChatMessage } from '@/domain/entities/chat';
import type { IChatRepository } from '@/domain/repositories/chat-repository';
import { ConductClinicalChatUseCase } from '@/domain/usecases/conduct-clinical-chat';
import { ChatRepositoryImpl } from '@/composition/chat';
import { scheduleLocalReminder, syncRemindersWithCloud } from '@/composition/reminders';
import type { ReminderData } from './reminder-suggestion-dialog';
import type { FollowUpAnswerEntry } from './chat-follow-up-wizard';
import { useChatConversation } from './use-chat-conversation';
import { useChatDialogs } from './use-chat-dialogs';
import { useChatDraft } from './use-chat-draft';
import { useChatHistory } from './use-chat-history';
import { useChatJourneyContext } from './use-chat-journey-context';
import { useChatMessageActions } from './use-chat-message-actions';
import { useChatSoapRecord } from './use-chat-soap-record';
import { useChatSoapContext } from './use-chat-soap-context';
import { useChatAutoSend, useChatSend } from './use-chat-send';
import { useChatToast } from './use-chat-toast';
import { useChatVoice } from './use-chat-voice';

export interface UseChatSessionParams {
  repository?: IChatRepository;
  initialHistory?: ChatConversationHistory | null;
}

/** Sesi chat klinis: keadaan percakapan, kirim/stream, riwayat, suara, dan dialog pendamping. */
export function useChatSession({ repository, initialHistory }: UseChatSessionParams) {
  const searchParams = useSearchParams();
  const prefill = searchParams?.get('prefill');
  const shouldSendPrefill = searchParams?.get('send') === '1';
  const journeyContext = useChatJourneyContext();
  const { activeScreeningContext, activeSoapRecordId } = journeyContext;

  const [useCase] = useState(
    () => new ConductClinicalChatUseCase(repository ?? new ChatRepositoryImpl()),
  );

  const conversation = useChatConversation(initialHistory);
  const { setMessages, setConsultationId, setHasEmergency, setEmergencyInstruction } = conversation;
  const { painScale, durationDays, setPainScale, setDurationDays } = conversation;
  const draft = useChatDraft(prefill);
  const dialogs = useChatDialogs();
  const { feedback, showToast } = useChatToast();
  const voice = useChatVoice(draft.setText, showToast);
  const messageActions = useChatMessageActions(showToast);
  const history = useChatHistory(useCase, conversation.applyHistory);
  const soapRecord = useChatSoapRecord(conversation.consultationId);
  const soapContext = useChatSoapContext();
  const send = useChatSend({
    useCase,
    conversation,
    activeScreeningContext,
    soapRecordId: soapRecord.soapRecordId ?? activeSoapRecordId,
    soapSelection: soapContext.selection,
    isLoadingHistory: history.isLoadingHistory,
    setText: draft.setText,
    stopListening: voice.stopListening,
    openCrisisSos: () => dialogs.setIsCrisisSosOpen(true),
  });
  const { sendClinicalQuery } = send;
  useChatAutoSend(prefill, shouldSendPrefill, sendClinicalQuery);

  const handleSendMessage = async () => {
    await sendClinicalQuery(draft.text);
  };

  const handleSuggestedAction = async (action: ChatSuggestedAction) => {
    if (action.kind === 'open_parameters') {
      dialogs.setIsParametersOpen(true);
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

  const handleCompleteFollowUpWizard = async (
    summaryText: string,
    patches: { durationDays?: number; painScale?: number },
    entries?: readonly FollowUpAnswerEntry[],
  ) => {
    const nextPain = patches.painScale !== undefined ? patches.painScale : painScale;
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
  };

  const handleConfirmNewConsultation = () => {
    messageActions.handleStopSpeak();
    voice.stopListening();
    setMessages([createWelcomeChatMessage()]);
    setConsultationId(undefined);
    setHasEmergency(false);
    setEmergencyInstruction(undefined);
    setPainScale(null);
    setDurationDays(null);
    draft.setText('');
    dialogs.setIsNewConsultationConfirmOpen(false);
    showToast('Konsultasi baru telah dimulai.');
  };

  const handleSaveReminder = (data: ReminderData) => {
    try {
      scheduleLocalReminder(data);
      void syncRemindersWithCloud();
      showToast(`Pengingat ${data.title} berhasil dijadwalkan.`);
    } catch {
      showToast('Pengingat gagal disimpan di penyimpanan browser.');
    }
  };

  return {
    prefill,
    feedback,
    soapContext,
    journeyContext,
    conversation,
    draft,
    dialogs,
    voice,
    messageActions,
    history,
    send,
    soapRecord,
    handleSendMessage,
    handleSuggestedAction,
    handleCompleteFollowUpWizard,
    handleConfirmNewConsultation,
    handleSaveReminder,
  };
}
