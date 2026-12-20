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
import { RadarMedicineDrawer } from './radar-medicine-drawer';
import { ReminderSuggestionDialog } from './reminder-suggestion-dialog';
import { useChatSession } from './use-chat-session';
import './chat-screen.css';

export { buildJourneyChatPrompt, ChatJourneyAttachBar } from './chat-journey-attach-bar';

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
  const { prefill, feedback, journeyContext, conversation, draft, dialogs, voice, messageActions, history, send, soapRecord } =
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
          onSoapSaved={soapRecord.rememberSavedRecord}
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
          activeJourney={journeyContext.activeJourney}
          prefill={prefill}
          text={draft.text}
          activeThinkingSteps={send.activeThinkingSteps}
          speakingMessageId={messageActions.speakingMessageId}
          messagesEndRef={send.messagesEndRef}
          onRetryHistory={history.loadConversationList}
          onAttachJourney={(promptText) => {
            draft.setText(promptText);
            draft.setClinicalReferralSource('Konteks Perjalanan Klinis Aktif');
          }}
          onSelectStarterPrompt={(p) => draft.setText(p)}
          onSpeak={messageActions.handleSpeak}
          onStopSpeak={messageActions.handleStopSpeak}
          onCopy={messageActions.handleCopy}
          onOpenReminder={dialogs.openReminder}
          onOpenRadar={dialogs.openRadar}
          onSuggestedAction={session.handleSuggestedAction}
          onCompleteFollowUpWizard={session.handleCompleteFollowUpWizard}
        />

        <div className="mb-2">
          <ChatProfileToggle />
        </div>

        {/* Pill Konteks Skrining Aktif (Otomatis terbaca AI) dan Chip Atribusi Rujukan Klinis (Zero-Retype) */}
        <ChatContextChips
          activeScreeningContext={journeyContext.activeScreeningContext}
          clinicalReferralSource={draft.clinicalReferralSource}
          text={draft.text}
          onReleaseJourneyContext={journeyContext.releaseJourneyContext}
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

      {/* Dialog Saran Pengingat Obat */}
      <ReminderSuggestionDialog
        isOpen={dialogs.isReminderOpen}
        title={dialogs.reminderTitle}
        onClose={() => dialogs.setIsReminderOpen(false)}
        onSave={session.handleSaveReminder}
      />

      {/* Drawer Radar In-Context */}
      <RadarMedicineDrawer
        isOpen={dialogs.isRadarDrawerOpen}
        medicineName={dialogs.activeRadarMedicine}
        onClose={() => dialogs.setIsRadarDrawerOpen(false)}
        onSetReminder={dialogs.openReminder}
      />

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
