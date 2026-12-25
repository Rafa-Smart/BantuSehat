import 'dart:async';

import 'package:flutter_tts/flutter_tts.dart';
import 'package:flutter/material.dart';

import '../../domain/services/chat_prefill.dart';

import 'package:flutter/services.dart';
import 'package:speech_to_text/speech_to_text.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/di/service_locator.dart';
import '../../core/network/phone_uri.dart';
import '../../core/theme/app_colors.dart';
import '../../core/widgets/brand_mark.dart';
import '../controllers/soap_groups_controller.dart';
import '../../domain/services/soap_group_rules.dart';
import '../widgets/chat_soap_context_sheet.dart';
import '../../core/widgets/loading/chat_skeletons.dart';
import '../widgets/chat/chat_history_sheet.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/entities/chat_entity.dart';
import '../../domain/entities/reminder_entity.dart';
import '../../domain/entities/soap_save_entities.dart';
import '../../domain/services/app_route_mapper.dart';
import '../../domain/services/chat_action_resolver.dart';
import '../widgets/chat_clarification_card.dart';
import '../widgets/chat_thinking_steps_widget.dart';
import '../widgets/clinical_markdown_text.dart';
import '../../core/config/feature_flags.dart';
import '../../domain/entities/chat_reminder_draft.dart';
import '../../domain/entities/medicine_recommendation_entity.dart';
import '../widgets/medicine_recommendation_sheet.dart';
import '../widgets/scan_profile_toggle.dart';
import '../widgets/reminder_suggestion_dialog.dart';
import '../widgets/save_to_soap_sheet.dart';
import '../widgets/sos_countdown_sheet.dart';
import '../widgets/tab_state_builder.dart';
import '../state/healty_app_state.dart';
import 'emergency_sos_screen.dart';
import 'reminder_screen.dart';
import 'screening_interview_screen.dart';
import 'screening_result_screen.dart';
import '../../domain/entities/chat_limits.dart';

part 'chat_screen_actions.dart';
part 'chat_screen_guidance.dart';
part 'chat_screen_bubble.dart';
part 'chat_screen_message_actions.dart';
part 'chat_screen_composer.dart';

class ChatScreen extends StatefulWidget {
  final HealtyAppState appState;

  const ChatScreen({super.key, required this.appState});

  @override
  State<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen> {
  final TextEditingController _controller = TextEditingController();
  final FocusNode _composerFocusNode = FocusNode();
  final ScrollController _scrollController = ScrollController();
  final SpeechToText _speech = SpeechToText();
  final FlutterTts _tts = FlutterTts();
  bool _speechAvailable = false;
  bool _isInitializingSpeech = false;
  bool _isListening = false;
  bool _isSpeaking = false;
  String? _speechLocaleId;
  String _voiceDraftPrefix = '';
  String? _speakingMessageId;
  String? _messageAnnouncementId;
  int _voiceRequestGeneration = 0;
  int? _activeVoiceRequestGeneration;
  int _ttsRequestGeneration = 0;
  Future<void>? _speechInitialization;

  /// Grup SOAP untuk picker chat; null bila pengguna belum login.
  SoapGroupsController? _soapGroups;
  Future<void>? _ttsInitialization;

  @override
  void initState() {
    super.initState();
    _composerFocusNode.addListener(_onComposerFocusChanged);
    _ttsInitialization = _initializeTts();
    unawaited(_ttsInitialization!);
    unawaited(widget.appState.loadScanProfilePreference());
    final auth = widget.appState.authRepository;
    if (auth != null) {
      _soapGroups = ServiceLocator.soapGroupsController(auth: auth)..load();
    }
    final existing = widget.appState.chatMessages;
    _lastCrisisCheckedId = existing.isEmpty ? null : existing.last.id;
  }

  /// Pesan AI terakhir yang sudah diperiksa untuk panel SOS krisis.
  String? _lastCrisisCheckedId;

  /// Seperti web: pesan AI baru dengan crisis_detected membuka panel SOS
  /// otomatis, paling sering sekali per 15 menit.
  void _maybeOpenCrisisSos(List<ChatMessageEntity> messages) {
    if (messages.isEmpty) return;
    final latest = messages.last;
    if (latest.id == _lastCrisisCheckedId) return;
    _lastCrisisCheckedId = latest.id;
    if (!latest.isAi || !latest.crisisDetected) return;
    if (!ServiceLocator.crisisSosThrottle().tryAcquire()) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      unawaited(showSosCountdownSheet(context, triggerSource: 'crisis_chat'));
    });
  }

  /// Membungkus setState agar bisa dipanggil dari file part (extension).
  void _update(VoidCallback fn) => setState(fn);

  @override
  void dispose() {
    _composerFocusNode.removeListener(_onComposerFocusChanged);
    _composerFocusNode.dispose();
    unawaited(_speech.cancel());
    unawaited(_tts.stop());
    _controller.dispose();
    _scrollController.dispose();
    _soapGroups?.dispose();
    super.dispose();
  }

  void _onComposerFocusChanged() {
    if (mounted) setState(() {});
  }

  void _scrollToLatestMessage() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !_scrollController.hasClients) return;
      _scrollController.animateTo(
        _scrollController.position.maxScrollExtent,
        duration: MediaQuery.disableAnimationsOf(context)
            ? Duration.zero
            : const Duration(milliseconds: 300),
        curve: Curves.easeOutCubic,
      );
    });
  }

  Future<void> _sendMessage() async {
    final text = _controller.text.trim();
    if (text.isEmpty ||
        widget.appState.isChatLoading ||
        widget.appState.isLoadingChatHistory) {
      return;
    }
    if (_isListening || _isInitializingSpeech) {
      _voiceRequestGeneration++;
      _activeVoiceRequestGeneration = null;
      try {
        await _speech.stop();
      } catch (_) {
        _showFeedbackMessage(
          'Input suara tidak dapat dihentikan. Pesan tetap akan dikirim.',
        );
      }
      if (!mounted) return;
      setState(() => _isListening = false);
    }
    _controller.clear();
    HapticFeedback.lightImpact();
    final previousMessageId = widget.appState.chatMessages.isEmpty
        ? null
        : widget.appState.chatMessages.last.id;
    final response = widget.appState.sendChatMessage(text);
    _scrollToLatestMessage();
    final sent = await response;
    if (!mounted) return;
    final messages = widget.appState.chatMessages;
    if (widget.appState.currentTabIndex == 1 && messages.isNotEmpty) {
      final latestMessage = messages.last;
      if (latestMessage.id != previousMessageId &&
          latestMessage.isAi &&
          (sent != latestMessage.isError)) {
        setState(() => _messageAnnouncementId = latestMessage.id);
      }
    }
    if (!sent && _controller.text.trim().isEmpty) {
      _controller.value = TextEditingValue(
        text: text,
        selection: TextSelection.collapsed(offset: text.length),
      );
    }
    _scrollToLatestMessage();
  }

  @override
  Widget build(BuildContext context) {
    return TabStateBuilder(
      appState: widget.appState,
      tabIndex: 1,
      builder: (context, _) {
        final highContrast = MediaQuery.highContrastOf(context);
        final messages = widget.appState.chatMessages;
        final isLoading = widget.appState.isChatLoading;
        final isLoadingHistory = widget.appState.isLoadingChatHistory;
        _maybeOpenCrisisSos(messages);

        // Auto-consume prefilled context message if set from Screening / Scanner
        final pendingDraft = widget.appState.consumePendingChatDraft();
        final shouldSendPendingDraft =
            pendingDraft != null &&
            widget.appState.consumePendingChatDraftSendFlag();
        final handoffs = ServiceLocator.scanChatHandoffController();
        if (pendingDraft != null) {
          handoffs.showReferral(inferClinicalReferralSource(pendingDraft));
        } else if (handoffs.hasPending) {
          // Rujukan scan→chat terstruktur (15 menit, sekali pakai) seperti web.
          final handoff = handoffs.consume();
          if (handoff != null) {
            WidgetsBinding.instance.addPostFrameCallback((_) {
              if (!mounted) return;
              _controller.text = handoff.prompt;
              _composerFocusNode.requestFocus();
            });
          }
        }
        if (pendingDraft != null && pendingDraft.isNotEmpty) {
          WidgetsBinding.instance.addPostFrameCallback((_) {
            _controller.text = pendingDraft;
            if (shouldSendPendingDraft) {
              unawaited(widget.appState.sendChatMessage(pendingDraft));
            } else {
              _composerFocusNode.requestFocus();
            }
          });
        }

        // Pertahankan peringatan sampai sesi ini ditutup.
        final hasEmergency =
            widget.appState.chatSessionIsEmergency ||
            messages.any((message) => message.isEmergency);

        return Scaffold(
          backgroundColor: Colors.transparent,
          body: LayoutBuilder(
            builder: (context, constraints) => Column(
              children: [
                Expanded(
                  child: ListView.builder(
                    controller: _scrollController,
                    physics: const BouncingScrollPhysics(),
                    padding: const EdgeInsets.fromLTRB(16, 12, 16, 20),
                    keyboardDismissBehavior:
                        ScrollViewKeyboardDismissBehavior.onDrag,
                    itemCount: messages.length + (isLoading ? 1 : 0) + 1,
                    itemBuilder: (context, index) {
                      if (index == 0) {
                        return Column(
                          children: [
                            Wrap(
                              alignment: WrapAlignment.end,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              spacing: 8,
                              runSpacing: 4,
                              children: [
                                _buildSoapContextButton(
                                  disabled: isLoading || isLoadingHistory,
                                ),
                                IconButton(
                                  tooltip: 'Riwayat chat',
                                  onPressed: isLoading || isLoadingHistory
                                      ? null
                                      : _showChatHistory,
                                  icon: const Icon(Icons.history_rounded),
                                ),
                                // Setara web: simpan percakapan tersimpan ke SOAP (aktif bila ada consultation_id).
                                SaveToSoapButton(
                                  onSaved:
                                      widget.appState.linkSoapRecordToJourney,
                                  secondary: true,
                                  enabled:
                                      !isLoading &&
                                      !isLoadingHistory &&
                                      widget.appState.consultationId != null,
                                  sources: SoapSources(
                                    consultationId:
                                        widget.appState.consultationId,
                                  ),
                                  onOpenRecord: (id) => openSavedSoapInApp(
                                    context,
                                    widget.appState,
                                    id,
                                  ),
                                ),
                                IconButton(
                                  tooltip:
                                      'Atur Parameter Klinis (Nyeri & Durasi)',
                                  onPressed: _showClinicalParameters,
                                  icon: const Icon(
                                    Icons.tune_outlined,
                                    size: 19,
                                  ),
                                ),
                                IconButton(
                                  tooltip: 'Konsultasi baru',
                                  onPressed: isLoading || isLoadingHistory
                                      ? null
                                      : _startNewConsultation,
                                  icon: const Icon(Icons.edit_square),
                                ),
                              ],
                            ),
                            _buildClinicalScopeBanner(),
                            if (widget.appState.isLoadingChatHistory)
                              Semantics(
                                container: true,
                                liveRegion: true,
                                label: 'Memuat riwayat percakapan.',
                                child: ExcludeSemantics(
                                  child: Padding(
                                    padding: EdgeInsets.only(top: 10),
                                    child: ChatConversationSkeleton(turns: 2),
                                  ),
                                ),
                              ),
                            if (widget.appState.chatHistoryErrorMessage != null)
                              Semantics(
                                container: true,
                                liveRegion: true,
                                child: Padding(
                                  padding: const EdgeInsets.only(top: 10),
                                  child: Container(
                                    padding: const EdgeInsets.all(12),
                                    decoration: BoxDecoration(
                                      color: highContrast
                                          ? Colors.white
                                          : AppColors.amber500.withValues(
                                              alpha: 0.1,
                                            ),
                                      borderRadius: BorderRadius.circular(14),
                                      border: Border.all(
                                        color: highContrast
                                            ? AppColors.textMain
                                            : AppColors.amber500.withValues(
                                                alpha: 0.3,
                                              ),
                                        width: highContrast ? 1.5 : 1,
                                      ),
                                    ),
                                    child: LayoutBuilder(
                                      builder: (context, constraints) {
                                        final message = Expanded(
                                          child: Text(
                                            widget
                                                .appState
                                                .chatHistoryErrorMessage!,
                                            style: AppTypography.bodySmall
                                                .copyWith(
                                                  color: highContrast
                                                      ? AppColors.textMain
                                                      : AppColors.textBody,
                                                ),
                                          ),
                                        );
                                        final retry = TextButton(
                                          onPressed: isLoadingHistory
                                              ? null
                                              : widget
                                                    .appState
                                                    .restoreLatestChatHistory,
                                          style: TextButton.styleFrom(
                                            minimumSize: const Size(48, 48),
                                          ),
                                          child: const Text('Coba lagi'),
                                        );
                                        final messageRow = Row(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          children: [
                                            Icon(
                                              Icons.cloud_off_outlined,
                                              color: highContrast
                                                  ? AppColors.textMain
                                                  : AppColors.amber500,
                                              size: 19,
                                            ),
                                            const SizedBox(width: 9),
                                            message,
                                          ],
                                        );
                                        final compact =
                                            constraints.maxWidth < 360 ||
                                            MediaQuery.textScalerOf(context)
                                                    .scale(14) >
                                                16;
                                        if (compact) {
                                          return Column(
                                            crossAxisAlignment:
                                                CrossAxisAlignment.stretch,
                                            children: [
                                              messageRow,
                                              Align(
                                                alignment:
                                                    Alignment.centerRight,
                                                child: retry,
                                              ),
                                            ],
                                          );
                                        }
                                        return Row(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          children: [
                                            Icon(
                                              Icons.cloud_off_outlined,
                                              color: highContrast
                                                  ? AppColors.textMain
                                                  : AppColors.amber500,
                                              size: 19,
                                            ),
                                            const SizedBox(width: 9),
                                            message,
                                            const SizedBox(width: 4),
                                            retry,
                                          ],
                                        );
                                      },
                                    ),
                                  ),
                                ),
                              ),
                            if (hasEmergency)
                              _buildRedFlagEmergencyNotice(
                                instruction:
                                    widget.appState.chatEmergencyInstruction,
                              ),
                            if (messages.length == 1 && !isLoadingHistory)
                              _buildStarterPrompts(),
                            const SizedBox(height: 12),
                          ],
                        );
                      }
                      final messageIndex = index - 1;
                      if (messageIndex == messages.length && isLoading) {
                        return _buildTypingIndicator();
                      }
                      final msg = messages[messageIndex];
                      final isLatestAi =
                          msg.isAi &&
                          !msg.isError &&
                          messageIndex ==
                              messages.lastIndexWhere(
                                (m) => m.isAi && !m.isError,
                              );
                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          _buildMessageItem(
                            msg,
                            precedingQuestion: _precedingQuestion(
                              messages,
                              messageIndex,
                            ),
                          ),
                          if (isLatestAi && msg.followUpQuestions.isNotEmpty)
                            Padding(
                              padding: const EdgeInsets.only(
                                left: 8,
                                right: 8,
                                bottom: 10,
                              ),
                              child: ChatClarificationCard(
                                questions: msg.followUpQuestions,
                                disabled: isLoading,
                                onComplete: (summaryText, answers) {
                                  unawaited(
                                    widget.appState.sendChatMessage(
                                      summaryText,
                                      clarificationAnswers: answers,
                                    ),
                                  );
                                },
                              ),
                            ),
                          if (msg.isAi &&
                              !msg.isError &&
                              msg.suggestedActions.isNotEmpty)
                            Padding(
                              padding: const EdgeInsets.only(
                                left: 8,
                                bottom: 10,
                              ),
                              child: Wrap(
                                spacing: 6,
                                runSpacing: 6,
                                children: msg.suggestedActions
                                    .map(
                                      (action) => _buildSuggestedActionChip(
                                        action,
                                        // Seperti web: balasan cepat hanya aktif di pesan AI terakhir.
                                        enabled:
                                            !(action.kind ==
                                                    ChatSuggestedActionKind
                                                        .quickReply &&
                                                !isLatestAi),
                                      ),
                                    )
                                    .toList(),
                              ),
                            ),
                        ],
                      );
                    },
                  ),
                ),
                if (constraints.maxHeight >= 480)
                  ListenableBuilder(
                    listenable: widget.appState,
                    builder: (context, _) => Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      child: ScanProfileToggle(
                        compact: true,
                        value: widget.appState.includeScanProfile,
                        enabled: !isLoading,
                        onChanged: (value) => unawaited(
                          widget.appState.setIncludeScanProfile(value),
                        ),
                      ),
                    ),
                  ),
                _buildInputArea(
                  isLoading,
                  isLoadingHistory: isLoadingHistory,
                  maxLines: constraints.maxHeight < 360 ? 2 : 4,
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildClinicalScopeBanner() => Padding(
    padding: const EdgeInsets.only(top: 6, bottom: 4),
    child: Text(
      'Informasi awal dari asisten AI, bukan diagnosis tenaga medis.',
      textAlign: TextAlign.center,
      style: AppTypography.caption.copyWith(color: AppColors.textMuted),
    ),
  );

  bool _showsUrgencyPill(ChatMessageEntity msg) =>
      msg.isEmergency ||
      msg.urgency == TriageUrgencyLevel.yellow ||
      msg.urgency == TriageUrgencyLevel.red;

  /// Chip kecil konteks hasil dari tombol konsultasi (setara web): AI membaca
  /// seluruh hasil ini di setiap pesan percakapan sampai pasien melepasnya.
  Widget _buildResultContextChip() {
    final resultContext = widget.appState.chatResultContext;
    if (resultContext == null) return const SizedBox.shrink();
    return Semantics(
      container: true,
      label: 'Konteks hasil dibaca AI',
      child: Container(
        width: double.infinity,
        margin: const EdgeInsets.only(bottom: 8),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 2),
        decoration: BoxDecoration(
          color: AppColors.teal50,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppColors.teal200),
        ),
        child: Row(
          children: [
            Expanded(
              child: Text(
                'Konteks: ${resultContext.title}',
                overflow: TextOverflow.ellipsis,
                style: AppTypography.caption.copyWith(
                  fontWeight: FontWeight.w700,
                  color: AppColors.teal800,
                ),
              ),
            ),
            TextButton(
              onPressed: widget.appState.releaseChatResultContext,
              child: const Text('Lepas'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildReferralChip() {
    final handoffs = ServiceLocator.scanChatHandoffController();
    return ListenableBuilder(
      listenable: Listenable.merge([handoffs, _controller]),
      builder: (context, _) {
        final source = handoffs.activeReferralSource;
        if (source == null || _controller.text.trim().isEmpty) {
          return const SizedBox.shrink();
        }
        return Container(
          width: double.infinity,
          margin: const EdgeInsets.only(bottom: 8),
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
          decoration: BoxDecoration(
            color: AppColors.sky100,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: AppColors.sky200),
          ),
          child: Row(
            children: [
              const Text('📋'),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  source,
                  overflow: TextOverflow.ellipsis,
                  style: AppTypography.caption.copyWith(
                    fontWeight: FontWeight.w700,
                    color: AppColors.navy800,
                  ),
                ),
              ),
              TextButton(
                onPressed: () {
                  _controller.clear();
                  handoffs.clearActiveReferral();
                },
                child: const Text('Bersihkan'),
              ),
            ],
          ),
        );
      },
    );
  }
}
