'use client';

import type { ChatConversationHistory } from '@/domain/entities/chat';
import type { IChatRepository } from '@/domain/repositories/chat-repository';
import { SosCountdownModal } from '@/presentation/sos/sos-countdown-modal';
import { ChatComposer } from './chat-composer';
import { ChatContextChips } from './chat-context-chips';
import { ChatSoapContextDialog } from './chat-soap-context-dialog';
import { ChatProfileToggle } from './chat-profile-toggle';
import { ChatHero } from './chat-hero';
import { ChatHistoryDialog } from './chat-history-dialog';
import { ChatMessageList } from './chat-message-list';
import { ChatNewConsultationDialog } from './chat-new-consultation-dialog';
import { ChatToolbar } from './chat-toolbar';
import { ClinicalParametersDialog } from './clinical-parameters-dialog';
import { ChatMedicineDialogs } from './chat-medicine-dialogs';
import { useChatSession } from './use-chat-session';
import './chat-screen.css';
import { MEDICINE_RECOMMENDATION_ENABLED } from '@/composition/recommendations';


export interface ChatScreenProps {
  repository?: IChatRepository;
  initialHistory?: ChatConversationHistory | null;
}

function ChatFeedbackToast({ message }: { message: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-[#1E293B] text-white text-xs sm:text-sm font-semibold shadow-xl animate-in fade-in slide-in-from-top duration-200"
    >
      {message}
    </div>
  );
}

export function ChatScreen({ repository, initialHistory }: ChatScreenProps) {
  const session = useChatSession({ repository, initialHistory });
  const { prefill, feedback, conversation, draft, dialogs, voice, messageActions, history, send } =
    session;

  return (
    <div className="chat-workspace w-full flex flex-col min-h-[435px] h-[calc(100dvh-11rem)] md:min-h-[390px] md:h-[calc(100dvh-60px)]">
      {feedback && <ChatFeedbackToast message={feedback} />}
      <ChatHero />

      <section className="chat-panel" aria-label="Percakapan dengan Bino">
        {/* Aksi percakapan */}
        <ChatToolbar
          consultationId={conversation.consultationId}
          isLoading={send.isLoading}
          isLoadingHistory={history.isLoadingHistory}
          onOpenHistory={history.loadConversationList}
          onOpenParameters={() => dialogs.setIsParametersOpen(true)}
          onRequestNewConsultation={() => dialogs.setIsNewConsultationConfirmOpen(true)}
          soapContextCount={session.soapContext.coveredCount}
          onOpenSoapContext={session.soapContext.openDialog}
        />

        {session.soapContext.isDialogOpen && (
          <ChatSoapContextDialog
            list={session.soapContext.list}
            selection={session.soapContext.selection}
            coveredCount={session.soapContext.coveredCount}
            isLoading={session.soapContext.isLoading}
            loadFailed={session.soapContext.loadFailed}
            onToggleGroup={session.soapContext.toggleGroup}
            onToggleRecord={session.soapContext.toggleRecord}
            onClear={session.soapContext.clearSelection}
            onClose={session.soapContext.closeDialog}
          />
        )}

        {history.isHistoryOpen && (
          <ChatHistoryDialog
            isLoadingHistory={history.isLoadingHistory}
            historyError={history.historyError}
            conversationHistory={history.conversationHistory}
            onClose={() => history.setIsHistoryOpen(false)}
            onOpenConversation={history.openConversation}
          />
        )}

        {/* Area Pesan Scrollable */}
        <ChatMessageList
          messages={conversation.messages}
          isLoading={send.isLoading}
          isLoadingHistory={history.isLoadingHistory}
          isHistoryOpen={history.isHistoryOpen}
          historyError={history.historyError}
          hasEmergency={conversation.hasEmergency}
          emergencyInstruction={conversation.emergencyInstruction}
          prefill={prefill}
          text={draft.text}
          activeThinkingSteps={send.activeThinkingSteps}
          revealingMessageId={send.revealingMessageId}
          onRevealTick={send.followReveal}
          onRevealDone={send.finishReveal}
          speakingMessageId={messageActions.speakingMessageId}
          messagesEndRef={send.messagesEndRef}
          onRetryHistory={history.loadConversationList}
          onSelectStarterPrompt={(p) => draft.setText(p)}
          onSpeak={messageActions.handleSpeak}
          onStopSpeak={messageActions.handleStopSpeak}
          onCopy={messageActions.handleCopy}
          onOpenReminderDraft={session.reminder.openDraft}
          recommendationsEnabled={MEDICINE_RECOMMENDATION_ENABLED}
          onOpenRecommendations={dialogs.openRecommendations}
          onSuggestedAction={session.handleSuggestedAction}
          onCompleteFollowUpWizard={session.handleCompleteFollowUpWizard}
        />

        <div className="mb-2 px-3">
          <ChatProfileToggle />
        </div>

        {/* Chip atribusi rujukan klinis (zero-retype). Konteks AI hanya dari pilihan SOAP pasien. */}
        <ChatContextChips
          resultContextTitle={session.resultContext.context?.title ?? null}
          onReleaseResultContext={session.resultContext.release}
          clinicalReferralSource={draft.clinicalReferralSource}
          text={draft.text}
          onClearReferral={() => {
            draft.setText('');
            draft.setClinicalReferralSource(null);
          }}
        />

        {/* Composer Input Area */}
        <div className="chat-composer-wrap">
          <ChatComposer
            text={draft.text}
            onChangeText={draft.setText}
            onSendMessage={session.handleSendMessage}
            onOpenParameters={() => dialogs.setIsParametersOpen(true)}
            onToggleVoice={voice.handleToggleVoice}
            isListening={voice.isListening}
            isLoading={send.isLoading}
            isVoiceSupported={voice.isVoiceSupported}
          />
        </div>
      </section>

      {/* Dialog Parameter Klinis */}
      <ClinicalParametersDialog
        isOpen={dialogs.isParametersOpen}
        painScale={conversation.painScale}
        durationDays={conversation.durationDays}
        onPainScaleChange={conversation.setPainScale}
        onDurationDaysChange={conversation.setDurationDays}
        onClose={() => dialogs.setIsParametersOpen(false)}
      />

      <ChatMedicineDialogs dialogs={dialogs} reminder={session.reminder} />

      {/* Dialog Konfirmasi Konsultasi Baru */}
      {dialogs.isNewConsultationConfirmOpen && (
        <ChatNewConsultationDialog
          onCancel={() => dialogs.setIsNewConsultationConfirmOpen(false)}
          onConfirm={session.handleConfirmNewConsultation}
        />
      )}
      <SosCountdownModal
        open={dialogs.isCrisisSosOpen}
        triggerSource="crisis_chat"
        onClose={() => dialogs.setIsCrisisSosOpen(false)}
      />
    </div>
  );
}
