import 'dart:async';

import 'package:flutter_tts/flutter_tts.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:speech_to_text/speech_to_text.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/di/service_locator.dart';
import '../../core/network/phone_uri.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/chat_entity.dart';
import '../../domain/entities/reminder_entity.dart';
import '../../domain/services/app_route_mapper.dart';
import '../../domain/services/chat_action_resolver.dart';
import '../widgets/chat_clarification_card.dart';
import '../widgets/chat_thinking_steps_widget.dart';
import '../widgets/clinical_markdown_text.dart';
import '../widgets/radar_medicine_sheet.dart';
import '../widgets/reminder_suggestion_dialog.dart';
import '../widgets/sos_countdown_sheet.dart';
import '../widgets/tab_state_builder.dart';
import '../widgets/clone_section_header.dart';
import '../state/healty_app_state.dart';
import 'emergency_sos_screen.dart';
import 'reminder_screen.dart';
import 'screening_interview_screen.dart';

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
  Future<void>? _ttsInitialization;

  @override
  void initState() {
    super.initState();
    _composerFocusNode.addListener(_onComposerFocusChanged);
    _ttsInitialization = _initializeTts();
    unawaited(_ttsInitialization!);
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

  @override
  void dispose() {
    _composerFocusNode.removeListener(_onComposerFocusChanged);
    _composerFocusNode.dispose();
    unawaited(_speech.cancel());
    unawaited(_tts.stop());
    _controller.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  void _onComposerFocusChanged() {
    if (mounted) setState(() {});
  }

  Future<void> _initializeVoice() async {
    var available = false;
    try {
      available = await _speech.initialize(
        onStatus: (status) {
          if (!mounted ||
              _activeVoiceRequestGeneration != _voiceRequestGeneration) {
            return;
          }
          if (status == 'notListening' || status == 'done') {
            setState(() {
              _isListening = false;
              _activeVoiceRequestGeneration = null;
            });
          }
        },
        onError: (error) {
          if (!mounted ||
              _activeVoiceRequestGeneration != _voiceRequestGeneration) {
            return;
          }
          setState(() {
            _isListening = false;
            _activeVoiceRequestGeneration = null;
          });
          _showFeedbackMessage('Input suara berhenti: ${error.errorMsg}');
        },
      );

      if (available) {
        final locales = await _speech.locales();
        for (final locale in locales) {
          if (locale.localeId.toLowerCase().startsWith('id')) {
            _speechLocaleId = locale.localeId;
            break;
          }
        }
      }
    } catch (_) {
      available = false;
    }

    if (mounted) {
      setState(() => _speechAvailable = available);
    }
  }

  Future<void> _initializeTts() async {
    try {
      await _tts.setLanguage('id-ID');
      await _tts.setSpeechRate(0.48);
      await _tts.setVolume(1.0);
      await _tts.setPitch(1.0);
      await _tts.awaitSpeakCompletion(true);
      _tts.setErrorHandler((_) {
        if (!mounted) return;
        setState(() {
          _isSpeaking = false;
          _speakingMessageId = null;
        });
        _showFeedbackMessage(
          'Jawaban belum bisa dibacakan oleh mesin suara perangkat.',
        );
      });
    } catch (_) {
      // Mesin TTS boleh tidak tersedia di perangkat tertentu.
      _ttsInitialization = null;
    }
  }

  Future<void> _toggleListening() async {
    if (_isListening) {
      _voiceRequestGeneration++;
      _activeVoiceRequestGeneration = null;
      HapticFeedback.selectionClick();
      try {
        await _speech.stop();
      } catch (_) {
        _showFeedbackMessage(
          'Input suara belum dapat dihentikan di perangkat ini.',
        );
      }
      if (mounted) setState(() => _isListening = false);
      return;
    }
    if (_isInitializingSpeech) return;
    final requestGeneration = ++_voiceRequestGeneration;

    if (!_speechAvailable) {
      setState(() => _isInitializingSpeech = true);
      try {
        _speechInitialization ??= _initializeVoice();
        await _speechInitialization;
      } finally {
        _speechInitialization = null;
        if (mounted) setState(() => _isInitializingSpeech = false);
      }
    }
    if (!mounted || requestGeneration != _voiceRequestGeneration) return;
    if (!_speechAvailable) {
      _showFeedbackMessage(
        'Pengenalan suara tidak tersedia. Pastikan izin mikrofon aktif dan mesin suara perangkat terpasang.',
      );
      return;
    }

    _voiceDraftPrefix = _controller.text.trim();
    _activeVoiceRequestGeneration = requestGeneration;
    try {
      HapticFeedback.selectionClick();
      await _speech.listen(
        listenOptions: SpeechListenOptions(
          localeId: _speechLocaleId,
          listenFor: const Duration(seconds: 45),
          pauseFor: const Duration(seconds: 4),
          partialResults: true,
        ),
        onResult: (result) {
          final recognized = result.recognizedWords.trim();
          if (recognized.isEmpty ||
              !mounted ||
              requestGeneration != _voiceRequestGeneration ||
              requestGeneration != _activeVoiceRequestGeneration) {
            return;
          }
          final prefix = _voiceDraftPrefix.isEmpty ? '' : '$_voiceDraftPrefix ';
          _controller.value = TextEditingValue(
            text: '$prefix$recognized',
            selection: TextSelection.collapsed(
              offset: prefix.length + recognized.length,
            ),
          );
        },
      );
      if (!mounted || requestGeneration != _voiceRequestGeneration) {
        _activeVoiceRequestGeneration = null;
        await _speech.stop();
        return;
      }
      if (mounted) {
        setState(
          () =>
              _isListening = _activeVoiceRequestGeneration == requestGeneration,
        );
      }
    } catch (_) {
      if (!mounted || requestGeneration != _voiceRequestGeneration) return;
      setState(() {
        _isListening = false;
        _activeVoiceRequestGeneration = null;
      });
      _showFeedbackMessage('Mikrofon belum bisa digunakan di perangkat ini.');
    }
  }

  Future<void> _speakMessage(ChatMessageEntity message) async {
    final requestGeneration = ++_ttsRequestGeneration;
    _ttsInitialization ??= _initializeTts();
    final pendingInitialization = _ttsInitialization;
    if (pendingInitialization != null) {
      await pendingInitialization;
    }
    if (!mounted || requestGeneration != _ttsRequestGeneration) return;
    final cleaned = _plainTextForSpeech(message.text);
    if (cleaned.isEmpty) return;

    if (_isSpeaking && _speakingMessageId == message.id) {
      try {
        await _tts.stop();
      } catch (_) {
        // Clear the visible state even when the device TTS cannot stop cleanly.
      }
      if (mounted && requestGeneration == _ttsRequestGeneration) {
        setState(() {
          _isSpeaking = false;
          _speakingMessageId = null;
        });
      }
      return;
    }

    try {
      await _tts.stop();
    } catch (_) {
      // Try to start the requested message after best-effort cancellation.
    }
    if (!mounted || requestGeneration != _ttsRequestGeneration) return;
    if (mounted) {
      setState(() {
        _isSpeaking = true;
        _speakingMessageId = message.id;
      });
    }
    try {
      final result = await _tts.speak(cleaned);
      if (!mounted || requestGeneration != _ttsRequestGeneration) return;
      if (result == 1) {
        setState(() {
          _isSpeaking = false;
          _speakingMessageId = null;
        });
        return;
      }
      setState(() {
        _isSpeaking = false;
        _speakingMessageId = null;
      });
      _showFeedbackMessage('Mesin suara perangkat belum siap digunakan.');
    } catch (_) {
      if (!mounted || requestGeneration != _ttsRequestGeneration) return;
      setState(() {
        _isSpeaking = false;
        _speakingMessageId = null;
      });
      _showFeedbackMessage('Mesin suara perangkat belum siap digunakan.');
    }
  }

  Future<void> _stopSpeaking() async {
    final requestGeneration = ++_ttsRequestGeneration;
    try {
      await _tts.stop();
    } catch (_) {
      // Reset the local control state even if the device TTS fails to stop.
    }
    if (!mounted || requestGeneration != _ttsRequestGeneration) return;
    setState(() {
      _isSpeaking = false;
      _speakingMessageId = null;
    });
  }

  String _plainTextForSpeech(String value) {
    return value
        .replaceAll(RegExp(r'\[([^\]]+)\]\([^)]*\)'), r'$1')
        .replaceAll(RegExp(r'[*_`#>~-]'), ' ')
        .replaceAll(RegExp(r'\s+'), ' ')
        .trim();
  }

  String _plainTextForCopy(String value) {
    return value
        .replaceAll(RegExp(r'^[ \t]*#{1,4}[ \t]+', multiLine: true), '')
        .replaceAll(RegExp(r'\*\*(.+?)\*\*'), r'$1')
        .replaceAll(RegExp(r'\*(.+?)\*'), r'$1')
        .replaceAll(RegExp(r'`([^`]+)`'), r'$1')
        .trim();
  }

  Future<void> _copyMessage(ChatMessageEntity message) async {
    final sections = <String>[
      _plainTextForCopy(message.text),
      if (message.emergencyInstruction?.trim().isNotEmpty == true)
        'Instruksi darurat:\n${_plainTextForCopy(message.emergencyInstruction!)}',
      if (message.citations.isNotEmpty)
        'Rujukan:\n${message.citations.map((citation) => '• ${citation.formatted}\n  ${citation.sourceUrl}').join('\n')}',
    ].where((section) => section.trim().isNotEmpty).toList();
    if (sections.isEmpty) return;

    try {
      await Clipboard.setData(ClipboardData(text: sections.join('\n\n')));
      HapticFeedback.lightImpact();
      _showFeedbackMessage('Jawaban dan rujukan berhasil disalin.');
    } catch (_) {
      _showFeedbackMessage('Jawaban belum berhasil disalin. Coba lagi.');
    }
  }

  void _showFeedbackMessage(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(content: Text(message), behavior: SnackBarBehavior.floating),
      );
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

  Future<void> _startNewConsultation() async {
    if (widget.appState.isChatLoading || widget.appState.isLoadingChatHistory) {
      return;
    }
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Mulai konsultasi baru?'),
        content: const Text(
          'Percakapan ini tetap tersimpan. Keluhan baru dimulai dengan konteks yang terpisah.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: const Text('Lanjutkan percakapan'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialogContext, true),
            child: const Text('Konsultasi baru'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;

    _voiceRequestGeneration++;
    _activeVoiceRequestGeneration = null;
    _ttsRequestGeneration++;
    if (_isListening || _isInitializingSpeech) {
      try {
        await _speech.stop();
      } catch (_) {
        // Continue starting a fresh consultation if the microphone fails to stop.
      }
    }
    if (_isSpeaking) {
      try {
        await _tts.stop();
      } catch (_) {
        // Reset the visible playback state even if the device TTS rejects stop.
      }
    }
    if (!mounted) return;
    setState(() {
      _isListening = false;
      _isSpeaking = false;
      _speakingMessageId = null;
      _messageAnnouncementId = null;
    });
    widget.appState.startNewConsultation();
    _controller.clear();
    if (_scrollController.hasClients) _scrollController.jumpTo(0);
  }

  Future<void> _showChatHistory() async {
    unawaited(widget.appState.loadChatHistoryList());
    if (!mounted) return;
    await showDialog<void>(
      context: context,
      builder: (dialogContext) => AnimatedBuilder(
        animation: widget.appState,
        builder: (context, _) => AlertDialog(
          title: const Text('Riwayat Chat'),
          content: SizedBox(
            width: 420,
            child: widget.appState.isLoadingChatHistory
                ? const Center(child: Padding(padding: EdgeInsets.all(24), child: CircularProgressIndicator()))
                : widget.appState.chatHistoryErrorMessage != null
                    ? Text(widget.appState.chatHistoryErrorMessage!)
                    : widget.appState.chatHistoryItems.isEmpty
                        ? const Text('Belum ada percakapan tersimpan.')
                        : ListView.separated(
                            shrinkWrap: true,
                            itemCount: widget.appState.chatHistoryItems.length,
                            separatorBuilder: (_, _) => const Divider(height: 1),
                            itemBuilder: (context, index) {
                              final item = widget.appState.chatHistoryItems[index];
                              final date = DateTime.tryParse(item.createdAt)?.toLocal();
                              final localizations = MaterialLocalizations.of(context);
                              final subtitle = date == null
                                  ? ''
                                  : '${localizations.formatMediumDate(date)} · ${localizations.formatTimeOfDay(TimeOfDay.fromDateTime(date))}';
                              return ListTile(
                                // Judul kosong memakai label web.
                                title: Text(item.title.isEmpty ? 'Konsultasi kesehatan' : item.title, maxLines: 1, overflow: TextOverflow.ellipsis),
                                subtitle: Text(subtitle),
                                onTap: () {
                                  Navigator.pop(dialogContext);
                                  unawaited(widget.appState.openChatConversation(item.consultationId));
                                },
                              );
                            },
                          ),
          ),
          actions: [TextButton(onPressed: () => Navigator.pop(dialogContext), child: const Text('Tutup'))],
        ),
      ),
    );
  }

  Future<void> _call119() async {
    final uri = safePhoneUri('119');
    try {
      if (uri != null && await launchUrl(uri)) return;
    } catch (_) {
      // Show a usable fallback below when the platform cannot place a call.
    }
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Panggilan tidak dapat dibuka. Hubungi 119 melalui aplikasi Telepon.',
          ),
          behavior: SnackBarBehavior.floating,
        ),
      );
    }
  }

  Future<void> _openCitationUrl(String url) async {
    final uri = Uri.tryParse(url);
    if (uri == null ||
        (uri.scheme != 'https' && uri.scheme != 'http') ||
        uri.host.isEmpty) {
      _showFeedbackMessage('Tautan rujukan tidak valid atau tidak tersedia.');
      return;
    }
    try {
      if (await launchUrl(uri, mode: LaunchMode.externalApplication)) {
        return;
      }
    } catch (_) {
      // Report a recoverable message below when the platform rejects the URL.
    }
    _showFeedbackMessage(
      'Tautan rujukan tidak dapat dibuka. Periksa koneksi internet lalu coba lagi.',
    );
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
            pendingDraft != null && widget.appState.consumePendingChatDraftSendFlag();
        final handoffs = ServiceLocator.scanChatHandoffController();
        if (pendingDraft != null) {
          handoffs.clearActiveReferral();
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
                            const CloneSectionHeader(
                              eyebrow: 'ASISTEN KESEHATAN',
                              title: 'Chat AI',
                              description: 'Diskusikan keluhan kesehatan dengan lebih mudah.',
                              glyph: '✳',
                            ),
                            if (widget.appState.activeJourney?.hasContext == true)
                              Card(
                                color: AppColors.sky100,
                                child: ListTile(
                                  leading: const Icon(Icons.medical_information_outlined),
                                  title: const Text('Konteks perjalanan klinis aktif'),
                                  subtitle: Text(widget.appState.activeJourney!.buildSummaryText()),
                                  trailing: IconButton(tooltip: 'Hapus konteks', icon: const Icon(Icons.close), onPressed: widget.appState.clearActiveJourney),
                                ),
                              ),
                            Wrap(
                              alignment: WrapAlignment.end,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              spacing: 8,
                              runSpacing: 4,
                              children: [
                                IconButton(
                                  tooltip: 'Riwayat Chat',
                                  onPressed: isLoading || isLoadingHistory ? null : _showChatHistory,
                                  icon: const Icon(Icons.history_rounded),
                                ),
                                if (messages.length >= 2) ...[
                                  OutlinedButton.icon(
                                    onPressed: isLoading || isLoadingHistory
                                        ? null
                                        : _completeConsultationAndOpenSoap,
                                    icon: const Icon(
                                      Icons.assignment_turned_in_rounded,
                                      size: 16,
                                      color: AppColors.navy800,
                                    ),
                                    label: const Text(
                                      'Simpan ke SOAP',
                                      style: TextStyle(
                                        fontSize: 12,
                                        fontWeight: FontWeight.bold,
                                        color: AppColors.navy800,
                                      ),
                                    ),
                                    style: OutlinedButton.styleFrom(
                                      side: const BorderSide(
                                        color: AppColors.sky300,
                                      ),
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 10,
                                        vertical: 8,
                                      ),
                                    ),
                                  ),
                                ],
                                IconButton(
                                  tooltip:
                                      'Atur Parameter Klinis (Nyeri & Durasi)',
                                  onPressed: _showClinicalParameters,
                                  icon: const Icon(
                                    Icons.tune_outlined,
                                    size: 19,
                                  ),
                                ),
                                TextButton(
                                  onPressed: isLoading || isLoadingHistory
                                      ? null
                                      : _startNewConsultation,
                                  child: const Text('Konsultasi baru'),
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
                                    child: LinearProgressIndicator(),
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
                          _buildMessageItem(msg),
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
                          if (msg.isAi && !msg.isError && msg.suggestedActions.isNotEmpty)
                            Padding(
                              padding: const EdgeInsets.only(left: 8, bottom: 10),
                              child: Wrap(
                                spacing: 6,
                                runSpacing: 6,
                                children: msg.suggestedActions
                                    .map(
                                      (action) => _buildSuggestedActionChip(
                                        action,
                                        // Seperti web: balasan cepat hanya aktif di pesan AI terakhir.
                                        enabled: !(action.kind ==
                                                ChatSuggestedActionKind.quickReply &&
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

  Widget _buildStarterPrompts() {
    final highContrast = MediaQuery.highContrastOf(context);
    const prompts = [
      'Saya demam sejak kemarin',
      'Saya batuk dan pilek',
      'Saya merasa nyeri',
    ];
    return Align(
      alignment: Alignment.centerLeft,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Semantics(
            header: true,
            child: Text(
              'Mulai dengan contoh',
              style: AppTypography.titleMedium.copyWith(
                color: AppColors.textMain,
              ),
            ),
          ),
          const SizedBox(height: 3),
          Text(
            'Ketuk contoh untuk mengisi pesan. Anda bisa mengubahnya sebelum dikirim.',
            style: AppTypography.bodySmall.copyWith(
              color: highContrast ? AppColors.textMain : AppColors.textMuted,
            ),
          ),
          const SizedBox(height: 9),
          Wrap(
            spacing: 8,
            runSpacing: 6,
            children: [
              for (final prompt in prompts)
                ConstrainedBox(
                  constraints: const BoxConstraints(minHeight: 48),
                  child: ActionChip(
                    label: Text(prompt),
                    labelStyle: AppTypography.bodySmall.copyWith(
                      color: AppColors.navy800,
                      fontWeight: FontWeight.w600,
                    ),
                    backgroundColor: Colors.white,
                    side: BorderSide(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.sky200,
                      width: highContrast ? 1.5 : 1,
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 5,
                    ),
                    onPressed: () {
                      HapticFeedback.selectionClick();
                      _controller
                        ..text = prompt
                        ..selection = TextSelection.collapsed(
                          offset: prompt.length,
                        );
                      _composerFocusNode.requestFocus();
                    },
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildClinicalScopeBanner() {
    final highContrast = MediaQuery.highContrastOf(context);
    return Container(
      width: double.infinity,
      margin: EdgeInsets.zero,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
      decoration: BoxDecoration(
        color: highContrast
            ? Colors.white
            : AppColors.sky100.withValues(alpha: 0.92),
        borderRadius: BorderRadius.circular(15),
        border: Border.all(
          color: highContrast ? AppColors.textMain : AppColors.sky200,
        ),
      ),
      child: Row(
        children: [
          Icon(
            Icons.info_outline_rounded,
            color: highContrast ? AppColors.textMain : AppColors.navy700,
            size: 19,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              'Asisten memberi informasi awal, bukan diagnosis tenaga medis.',
              style: AppTypography.bodySmall.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textBody,
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildRedFlagEmergencyNotice({String? instruction}) {
    final highContrast = MediaQuery.highContrastOf(context);
    return Container(
      margin: const EdgeInsets.symmetric(vertical: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: highContrast
            ? Colors.white
            : AppColors.rose500.withValues(alpha: 0.2),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: highContrast ? AppColors.textMain : AppColors.rose500,
          width: highContrast ? 1.5 : 1,
        ),
      ),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final messageContent = Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(
                Icons.warning_amber_rounded,
                color: highContrast ? AppColors.textMain : AppColors.rose500,
                size: 28,
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'KEDARURATAN MEDIS TERDETEKSI',
                      style: AppTypography.caption.copyWith(
                        color: highContrast
                            ? AppColors.textMain
                            : AppColors.rose500,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.5,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      instruction?.trim().isNotEmpty == true
                          ? instruction!.trim()
                          : 'Segera hubungi ambulans 119 atau menuju IGD terdekat. Jangan menunda pertolongan.',
                      style: AppTypography.caption.copyWith(
                        color: AppColors.textMain,
                        fontSize: 13,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          );
          final message = Semantics(
            liveRegion: true,
            label:
                'Kedaruratan medis terdeteksi. ${instruction?.trim().isNotEmpty == true ? instruction!.trim() : 'Segera hubungi ambulans 119 atau menuju IGD terdekat. Jangan menunda pertolongan.'}',
            child: ExcludeSemantics(child: messageContent),
          );
          final callButton = ElevatedButton.icon(
            style: ElevatedButton.styleFrom(
              minimumSize: const Size(0, 48),
              backgroundColor: highContrast
                  ? AppColors.navy800
                  : AppColors.rose500,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(horizontal: 14),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(14),
              ),
            ),
            icon: const Icon(Icons.phone_in_talk, size: 18),
            label: const Text(
              'Buka Telepon • 119',
              style: TextStyle(fontWeight: FontWeight.w700),
            ),
            onPressed: _call119,
          );
          final useVerticalLayout =
              constraints.maxWidth < 360 ||
              MediaQuery.textScalerOf(context).scale(14) > 16;

          if (useVerticalLayout) {
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [message, const SizedBox(height: 10), callButton],
            );
          }

          return Row(
            children: [
              Expanded(child: message),
              const SizedBox(width: 10),
              callButton,
            ],
          );
        },
      ),
    );
  }

  void _showClinicalParameters() {
    FocusScope.of(context).unfocus();
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      backgroundColor: AppColors.surfacePure,
      builder: (sheetContext) => SafeArea(
        top: false,
        child: SingleChildScrollView(
          child: ListenableBuilder(
            listenable: widget.appState,
            builder: (context, _) => Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                _buildClinicalParameterBar(),
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                  child: SizedBox(
                    width: double.infinity,
                    child: FilledButton(
                      onPressed: () => Navigator.pop(sheetContext),
                      child: const Text('Selesai'),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildClinicalParameterBar() {
    final highContrast = MediaQuery.highContrastOf(context);
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
      decoration: BoxDecoration(
        color: highContrast
            ? Colors.white
            : AppColors.surfacePure.withValues(alpha: 0.92),
        border: Border(
          top: BorderSide(
            color: highContrast ? AppColors.textMain : AppColors.sky200,
            width: highContrast ? 1.5 : 1,
          ),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Parameter klinis',
                style: AppTypography.titleLarge.copyWith(
                  color: AppColors.textMain,
                  fontSize: 17,
                ),
              ),
              const SizedBox(height: 5),
              Text(
                'Nyeri ${widget.appState.painScale == null ? 'belum dicatat' : '${widget.appState.painScale}/10'}, durasi ${widget.appState.durationDays == null ? 'belum dicatat' : '${widget.appState.durationDays} hari'}',
                style: AppTypography.bodySmall.copyWith(
                  color: highContrast ? AppColors.textMain : AppColors.textBody,
                  fontSize: 13,
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Text(
                    'Skala nyeri',
                    style: AppTypography.bodyMedium.copyWith(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.textBody,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const Spacer(),
                  Text(
                    widget.appState.painScale == null
                        ? 'Belum dicatat'
                        : '${widget.appState.painScale}/10',
                    style: const TextStyle(
                      color: AppColors.textMain,
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ],
              ),
              Slider(
                value: (widget.appState.painScale ?? 0).toDouble(),
                min: 0,
                max: 10,
                divisions: 10,
                label: '${widget.appState.painScale ?? 0}/10',
                semanticFormatterCallback: (value) {
                  final selectedPainScale = widget.appState.painScale;
                  return selectedPainScale == null
                      ? 'Skala nyeri belum dicatat. Posisi ${value.toInt()} dari 10'
                      : 'Skala nyeri ${value.toInt()} dari 10';
                },
                activeColor: highContrast
                    ? AppColors.textMain
                    : (widget.appState.painScale ?? 0) > 6
                    ? AppColors.rose500
                    : AppColors.sky500,
                onChanged: (v) => widget.appState.setPainScale(v.toInt()),
              ),
              if (widget.appState.painScale != null)
                Align(
                  alignment: Alignment.centerRight,
                  child: TextButton(
                    onPressed: () => widget.appState.setPainScale(null),
                    child: const Text('Hapus nilai nyeri'),
                  ),
                ),
              Text(
                'Durasi keluhan',
                style: TextStyle(
                  color: highContrast ? AppColors.textMain : AppColors.textBody,
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                ),
              ),
              Row(
                children: [
                  if (widget.appState.durationDays != null)
                    IconButton(
                      tooltip: 'Kurangi durasi keluhan',
                      constraints: const BoxConstraints(
                        minWidth: 48,
                        minHeight: 48,
                      ),
                      icon: Icon(
                        Icons.remove_circle_outline,
                        color: highContrast
                            ? AppColors.textMain
                            : AppColors.textMuted,
                      ),
                      onPressed: widget.appState.durationDays == 0
                          ? null
                          : () => widget.appState.setDurationDays(
                              widget.appState.durationDays! - 1,
                            ),
                    ),
                  Expanded(
                    child: Center(
                      child: Text(
                        widget.appState.durationDays == null
                            ? 'Belum dicatat'
                            : '${widget.appState.durationDays} hari',
                        style: const TextStyle(
                          color: AppColors.textMain,
                          fontWeight: FontWeight.w600,
                          fontSize: 14,
                        ),
                      ),
                    ),
                  ),
                  IconButton(
                    tooltip: 'Tambah durasi keluhan',
                    constraints: const BoxConstraints(
                      minWidth: 48,
                      minHeight: 48,
                    ),
                    icon: Icon(
                      Icons.add_circle_outline,
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.textMuted,
                    ),
                    onPressed: (widget.appState.durationDays ?? 0) >= 365
                        ? null
                        : () => widget.appState.setDurationDays(
                            (widget.appState.durationDays ?? 0) + 1,
                          ),
                  ),
                  if (widget.appState.durationDays != null)
                    IconButton(
                      tooltip: 'Hapus durasi keluhan',
                      constraints: const BoxConstraints(
                        minWidth: 48,
                        minHeight: 48,
                      ),
                      icon: Icon(
                        Icons.close,
                        color: highContrast
                            ? AppColors.textMain
                            : AppColors.textMuted,
                      ),
                      onPressed: () => widget.appState.setDurationDays(-1),
                    ),
                ],
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildMessageItem(ChatMessageEntity msg) {
    final isAi = msg.isAi;
    final isEmergency = msg.isEmergency;
    final isError = msg.isError;
    final isWelcomeMessage = msg.id.startsWith('welcome-');
    final highContrast = MediaQuery.highContrastOf(context);
    final isMessageSpeaking = _isSpeaking && _speakingMessageId == msg.id;

    Color bubbleColor = isError && !highContrast
        ? AppColors.amber500.withValues(alpha: 0.12)
        : isAi
        ? Colors.white
        : AppColors.navy800;
    Color borderColor = isAi
        ? highContrast
              ? AppColors.textMain
              : AppColors.sky200
        : AppColors.navy800;
    if (isError) {
      borderColor = highContrast ? AppColors.textMain : AppColors.amber500;
    }
    final urgencyColor = highContrast
        ? AppColors.textMain
        : switch (msg.urgency) {
            TriageUrgencyLevel.unknown => AppColors.textMuted,
            TriageUrgencyLevel.green => AppColors.triageGreen,
            TriageUrgencyLevel.yellow => AppColors.triageYellow,
            TriageUrgencyLevel.red => AppColors.triageRed,
          };

    if (isEmergency) {
      bubbleColor = highContrast
          ? Colors.white
          : AppColors.rose500.withValues(alpha: 0.2);
      borderColor = highContrast ? AppColors.textMain : AppColors.rose500;
    }

    final messageBubble = Align(
      alignment: isAi ? Alignment.centerLeft : Alignment.centerRight,
      child: Container(
        constraints: BoxConstraints(
          maxWidth: MediaQuery.of(context).size.width * 0.84,
        ),
        margin: const EdgeInsets.symmetric(vertical: 6),
        child: FrostedGlassCard(
          useRepaintBoundary: false,
          borderRadius: BorderRadius.only(
            topLeft: const Radius.circular(20),
            topRight: const Radius.circular(20),
            bottomLeft: Radius.circular(isAi ? 6 : 20),
            bottomRight: Radius.circular(isAi ? 20 : 6),
          ),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          backgroundColor: bubbleColor,
          borderColor: borderColor,
          borderWidth: highContrast ? 1.5 : 1,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (isAi) ...[
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      isError
                          ? Icons.error_outline_rounded
                          : isEmergency
                          ? Icons.warning_rounded
                          : Icons.health_and_safety_rounded,
                      color: highContrast
                          ? AppColors.textMain
                          : isError
                          ? AppColors.amber500
                          : isEmergency
                          ? AppColors.rose500
                          : AppColors.sky500,
                      size: 16,
                    ),
                    const SizedBox(width: 6),
                    Flexible(
                      child: Text(
                        isError
                            ? 'Pesan belum terkirim'
                            : isEmergency
                            ? 'Peringatan darurat'
                            : 'Asisten BantuSehat',
                        style: AppTypography.eyebrow.copyWith(
                          color: highContrast
                              ? AppColors.textMain
                              : isError
                              ? AppColors.amber500
                              : isEmergency
                              ? AppColors.rose500
                              : AppColors.sky500,
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                ),
                if (!isWelcomeMessage && !isError) ...[
                  const SizedBox(height: 8),
                  Container(
                    margin: const EdgeInsets.only(bottom: 8),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: highContrast
                          ? Colors.white
                          : urgencyColor.withValues(alpha: 0.1),
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(color: urgencyColor),
                    ),
                    child: Text(
                      msg.isEmergency
                          ? 'KODE MERAH • DARURAT'
                          : msg.urgency.displayName,
                      style: AppTypography.eyebrow.copyWith(
                        color: urgencyColor,
                        fontSize: 12,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                ],
              ],
              if (isAi && !isError && msg.thinkingSteps.isNotEmpty)
                ChatThinkingStepsWidget(
                  steps: msg.thinkingSteps,
                  isStreaming: false,
                ),
              ClinicalMarkdownText(
                data: msg.text,
                style: AppTypography.bodyMedium.copyWith(
                  color: isAi
                      ? highContrast
                            ? AppColors.textMain
                            : AppColors.textBody
                      : Colors.white,
                  height: 1.5,
                  fontSize: 14,
                ),
              ),
              if (isAi && !isWelcomeMessage && !isError) ...[
                Builder(
                  builder: (context) {
                    final detectedMeds = _extractDetectedMedicines(msg.text);
                    if (detectedMeds.isEmpty) return const SizedBox.shrink();
                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const SizedBox(height: 8),
                        ...detectedMeds.map(
                          (med) => _buildMedicineActionCard(med),
                        ),
                      ],
                    );
                  },
                ),
              ],
              if (isEmergency &&
                  (msg.emergencyInstruction?.trim().isNotEmpty ?? false)) ...[
                const SizedBox(height: 10),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: highContrast
                        ? Colors.white
                        : AppColors.rose500.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.rose500,
                      width: highContrast ? 1.5 : 1,
                    ),
                  ),
                  child: ClinicalMarkdownText(
                    data: msg.emergencyInstruction!,
                    style: AppTypography.bodyMedium.copyWith(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.textBody,
                      fontWeight: FontWeight.w700,
                      height: 1.4,
                    ),
                  ),
                ),
              ],
              if (isAi && msg.conversationPersisted == false) ...[
                const SizedBox(height: 6),
                Text(
                  'Percakapan ini belum tersimpan; riwayat mungkin tidak tersedia setelah layar ditutup.',
                  style: AppTypography.caption.copyWith(
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.textMuted,
                    fontSize: 12,
                  ),
                ),
              ],
              if (isAi && !isError) _buildReminderAction(msg),
              if (isAi &&
                  !isError &&
                  (msg.text.trim().isNotEmpty ||
                      msg.emergencyInstruction?.trim().isNotEmpty == true))
                Align(
                  alignment: Alignment.centerRight,
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      IconButton(
                        tooltip: 'Salin jawaban dan rujukan',
                        constraints: const BoxConstraints(
                          minWidth: 48,
                          minHeight: 48,
                        ),
                        padding: EdgeInsets.zero,
                        style: IconButton.styleFrom(
                          backgroundColor: highContrast
                              ? Colors.white
                              : AppColors.sky100,
                          foregroundColor: highContrast
                              ? AppColors.textMain
                              : AppColors.navy800,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(14),
                            side: BorderSide(
                              color: highContrast
                                  ? AppColors.textMain
                                  : AppColors.sky200,
                              width: highContrast ? 1.5 : 1,
                            ),
                          ),
                        ),
                        icon: const Icon(Icons.copy_rounded, size: 19),
                        onPressed: () => _copyMessage(msg),
                      ),
                      if (msg.text.trim().isNotEmpty)
                        IconButton(
                          tooltip: isMessageSpeaking
                              ? 'Hentikan suara'
                              : 'Bacakan jawaban',
                          constraints: const BoxConstraints(
                            minWidth: 48,
                            minHeight: 48,
                          ),
                          padding: EdgeInsets.zero,
                          style: IconButton.styleFrom(
                            backgroundColor: highContrast
                                ? Colors.white
                                : AppColors.sky100,
                            foregroundColor: highContrast
                                ? AppColors.textMain
                                : AppColors.navy800,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(14),
                              side: BorderSide(
                                color: highContrast
                                    ? AppColors.textMain
                                    : AppColors.sky200,
                                width: highContrast ? 1.5 : 1,
                              ),
                            ),
                          ),
                          icon: Icon(
                            isMessageSpeaking
                                ? Icons.stop_circle_outlined
                                : Icons.volume_up_outlined,
                            size: 20,
                          ),
                          onPressed: () => isMessageSpeaking
                              ? _stopSpeaking()
                              : _speakMessage(msg),
                        ),
                    ],
                  ),
                ),
              if (msg.citations.isNotEmpty) ...[
                const SizedBox(height: 12),
                Wrap(
                  spacing: 6,
                  runSpacing: 8,
                  children: msg.citations.map((c) {
                    Future<void> openCitation() =>
                        _openCitationUrl(c.sourceUrl);

                    return Semantics(
                      button: true,
                      label: 'Rujukan: ${c.formatted}',
                      hint: 'Buka sumber rujukan di browser.',
                      onTap: openCitation,
                      child: ExcludeSemantics(
                        child: Material(
                          color: highContrast
                              ? Colors.white
                              : AppColors.sky500.withValues(alpha: 0.12),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                            side: BorderSide(
                              color: highContrast
                                  ? AppColors.navy800
                                  : AppColors.sky500.withValues(alpha: 0.26),
                              width: highContrast ? 1.5 : 1,
                            ),
                          ),
                          child: InkWell(
                            borderRadius: BorderRadius.circular(12),
                            onTap: openCitation,
                            child: ConstrainedBox(
                              constraints: BoxConstraints(
                                minHeight: 48,
                                maxWidth:
                                    MediaQuery.of(context).size.width * 0.72,
                              ),
                              child: Padding(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 11,
                                  vertical: 8,
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    const Icon(
                                      Icons.bookmark_outline_rounded,
                                      color: AppColors.navy800,
                                      size: 16,
                                    ),
                                    const SizedBox(width: 6),
                                    Flexible(
                                      child: Text(
                                        c.formatted,
                                        style: AppTypography.caption.copyWith(
                                          color: highContrast
                                              ? AppColors.navy950
                                              : AppColors.navy700,
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                    );
                  }).toList(),
                ),
              ],
              const SizedBox(height: 4),
              Align(
                alignment: Alignment.centerRight,
                child: Text(
                  MaterialLocalizations.of(context).formatTimeOfDay(
                    TimeOfDay.fromDateTime(msg.timestamp.toLocal()),
                  ),
                  style: AppTypography.caption.copyWith(
                    color: isAi
                        ? highContrast
                              ? AppColors.textMain
                              : AppColors.textMuted
                        : highContrast
                        ? Colors.white
                        : Colors.white.withValues(alpha: 0.78),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
    if (!isError) {
      return Semantics(
        container: true,
        liveRegion: _messageAnnouncementId == msg.id,
        label: _messageAnnouncementId == msg.id
            ? 'Jawaban baru dari asisten BantuSehat tersedia.'
            : null,
        child: messageBubble,
      );
    }
    return Semantics(
      container: true,
      liveRegion: _messageAnnouncementId == msg.id,
      label: 'Pesan belum terkirim. ${msg.text}',
      child: ExcludeSemantics(child: messageBubble),
    );
  }

  Widget _buildReminderAction(ChatMessageEntity msg) {
    if (!msg.isAi) return const SizedBox.shrink();
    final highContrast = MediaQuery.highContrastOf(context);
    final lower = msg.text.toLowerCase();
    final hasMedHint =
        lower.contains('obat') ||
        lower.contains('tablet') ||
        lower.contains('parasetamol') ||
        lower.contains('diminum') ||
        lower.contains('kapsul') ||
        lower.contains('sirup') ||
        lower.contains('dosis');

    if (!hasMedHint) return const SizedBox.shrink();

    return Padding(
      padding: const EdgeInsets.only(top: 8, bottom: 4),
      child: FilledButton.tonalIcon(
        style: FilledButton.styleFrom(
          foregroundColor: highContrast
              ? AppColors.textMain
              : AppColors.navy800,
          backgroundColor: highContrast ? Colors.white : AppColors.sky100,
          minimumSize: const Size(48, 48),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
            side: BorderSide(
              color: highContrast ? AppColors.textMain : AppColors.sky200,
              width: highContrast ? 1.5 : 1,
            ),
          ),
        ),
        onPressed: () {
          ReminderSuggestionDialog.show(
            context,
            appState: widget.appState,
            title: '',
            type: ReminderType.medication,
            source: ReminderSource.triageChat,
          );
        },
        icon: const Icon(Icons.alarm_add_rounded),
        label: const Text('Atur pengingat'),
      ),
    );
  }

  Widget _buildTypingIndicator() {
    final highContrast = MediaQuery.highContrastOf(context);
    return Semantics(
      liveRegion: true,
      label: 'Asisten sedang menyiapkan jawaban.',
      child: ExcludeSemantics(
        child: Align(
          alignment: Alignment.centerLeft,
          child: ConstrainedBox(
            constraints: BoxConstraints(
              maxWidth: MediaQuery.of(context).size.width * 0.78,
            ),
            child: Container(
              margin: const EdgeInsets.symmetric(vertical: 6),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: BoxDecoration(
                color: highContrast
                    ? Colors.white
                    : AppColors.surfacePure.withValues(alpha: 0.76),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: highContrast ? AppColors.textMain : AppColors.sky200,
                  width: highContrast ? 1.5 : 1,
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (widget.appState.activeThinkingSteps.isNotEmpty)
                    ChatThinkingStepsWidget(
                      steps: widget.appState.activeThinkingSteps,
                      isStreaming: true,
                    ),
                  Row(
                    children: [
                      SizedBox(
                        width: 14,
                        height: 14,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: highContrast
                              ? AppColors.textMain
                              : AppColors.sky500,
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          'Menyusun panduan klinis yang aman untuk Anda...',
                          style: AppTypography.caption.copyWith(
                            color: highContrast
                                ? AppColors.textMain
                                : AppColors.textMuted,
                            fontSize: 12,
                            fontStyle: FontStyle.italic,
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildSuggestedActionChip(
    ChatSuggestedAction action, {
    required bool enabled,
  }) {
    final (Color background, Color foreground, Color border) = switch (action.tone) {
      ChatSuggestedActionTone.danger => (AppColors.rose600, Colors.white, AppColors.rose600),
      ChatSuggestedActionTone.primary => (AppColors.sky100, AppColors.navy800, AppColors.sky200),
      ChatSuggestedActionTone.secondary => (AppColors.surfacePure, AppColors.textMain, AppColors.sky200),
    };
    final icon = switch (action.kind) {
      ChatSuggestedActionKind.emergencyCall => Icons.call_rounded,
      ChatSuggestedActionKind.navigate => Icons.arrow_forward_rounded,
      ChatSuggestedActionKind.openParameters => Icons.tune_rounded,
      ChatSuggestedActionKind.quickReply => Icons.reply_rounded,
    };
    return ActionChip(
      key: Key('chat-action-${action.id}'),
      avatar: Icon(icon, size: 16, color: foreground),
      label: Text(action.label),
      labelStyle: AppTypography.caption.copyWith(
        fontWeight: FontWeight.w700,
        color: foreground,
      ),
      backgroundColor: background,
      side: BorderSide(color: border),
      onPressed: enabled ? () => unawaited(_onSuggestedAction(action)) : null,
    );
  }

  Future<void> _onSuggestedAction(ChatSuggestedAction action) async {
    final state = widget.appState;
    final intent = resolveChatAction(
      action,
      currentPainScale: state.painScale,
      currentDurationDays: state.durationDays,
    );
    switch (intent) {
      case OpenParametersIntent():
        _showClinicalParameters();
      case SendQuickReplyIntent():
        if (action.patchPainScale != null) state.setPainScale(intent.painScale);
        if (action.patchDurationDays != null && intent.durationDays != null) {
          state.setDurationDays(intent.durationDays!);
        }
        await state.sendChatMessage(
          intent.text,
          mode: intent.mode,
          deepenRound: intent.deepenRound ?? 0,
        );
      case NavigateIntent(:final destination):
        _navigateTo(destination, title: action.label);
      case CallIntent(:final uri):
        try {
          await launchUrl(uri);
        } catch (_) {
          if (!mounted) return;
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Tidak dapat membuka panggilan 119.')),
          );
        }
      case NoopIntent():
        break;
    }
  }

  void _navigateTo(AppDestination destination, {required String title}) {
    final state = widget.appState;
    switch (destination.section) {
      case AppSection.scanner:
        state.setScannerTab(switch (destination.scanTab) {
          'derma' => 1,
          'wound' => 2,
          _ => 0,
        });
        state.setTabIndex(2);
      case AppSection.radar:
        state.setTabIndex(3);
      case AppSection.soap:
        state.setTabIndex(4);
      case AppSection.chat:
        break;
      case AppSection.home:
        state.setTabIndex(0);
      case AppSection.reminders:
        Navigator.of(context).push(
          MaterialPageRoute(builder: (_) => ReminderScreen(appState: state)),
        );
      case AppSection.screening:
        final module = destination.screeningModule;
        if (module == null) {
          state.setTabIndex(0);
          return;
        }
        Navigator.of(context).push(
          MaterialPageRoute(
            builder: (_) => ScreeningInterviewScreen(
              appState: state,
              moduleId: module,
              moduleTitle: title,
            ),
          ),
        );
      case AppSection.sos:
        Navigator.of(context).push(
          MaterialPageRoute(builder: (_) => EmergencySosScreen(appState: state)),
        );
    }
  }

  /// Chip atribusi rujukan klinis (setara web): tampil selama draf terisi.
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

  Widget _buildInputArea(
    bool isLoading, {
    required bool isLoadingHistory,
    int maxLines = 4,
  }) {
    final inputBlocked = isLoading || isLoadingHistory;
    final highContrast = MediaQuery.highContrastOf(context);
    final composerFocused = _composerFocusNode.hasFocus;
    return SafeArea(
      top: false,
      child: Container(
        padding: const EdgeInsets.fromLTRB(16, 10, 16, 8),
        decoration: BoxDecoration(
          color: AppColors.surfacePure.withValues(alpha: 0.98),
          border: Border(
            top: BorderSide(
              color: highContrast ? AppColors.textMain : AppColors.sky200,
              width: highContrast ? 1.5 : 1,
            ),
          ),
          boxShadow: highContrast
              ? const []
              : const [
                  BoxShadow(
                    color: Color(0x0A17313B),
                    blurRadius: 16,
                    offset: Offset(0, -5),
                  ),
                ],
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            _buildReferralChip(),
            if (_isListening || _isInitializingSpeech) ...[
              Semantics(
                liveRegion: true,
                label: _isInitializingSpeech
                    ? 'Menyiapkan mikrofon.'
                    : 'Mikrofon aktif. BantuSehat sedang mendengarkan. '
                          'Ketuk tombol berhenti untuk menyelesaikan input suara.',
                child: ExcludeSemantics(
                  child: Container(
                    width: double.infinity,
                    margin: const EdgeInsets.only(bottom: 8),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 8,
                    ),
                    decoration: BoxDecoration(
                      color: highContrast
                          ? Colors.white
                          : AppColors.rose500.withValues(alpha: 0.08),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(
                        color: highContrast
                            ? AppColors.rose500
                            : AppColors.rose500.withValues(alpha: 0.35),
                      ),
                    ),
                    child: Row(
                      children: [
                        if (_isInitializingSpeech)
                          const ExcludeSemantics(
                            child: SizedBox.square(
                              dimension: 17,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: AppColors.rose500,
                              ),
                            ),
                          )
                        else
                          const Icon(
                            Icons.mic_rounded,
                            size: 18,
                            color: AppColors.rose500,
                          ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            _isInitializingSpeech
                                ? 'Menyiapkan mikrofon…'
                                : 'Mendengarkan… Ketuk tombol berhenti '
                                      'setelah selesai.',
                            style: AppTypography.bodySmall.copyWith(
                              color: AppColors.textMain,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
            Row(
              children: [
                Expanded(
                  child: AnimatedContainer(
                    duration: MediaQuery.disableAnimationsOf(context)
                        ? Duration.zero
                        : const Duration(milliseconds: 180),
                    curve: Curves.easeOutCubic,
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(22),
                      border: Border.all(
                        color: composerFocused
                            ? AppColors.navy800
                            : highContrast
                            ? AppColors.textMain
                            : AppColors.sky200,
                        width: composerFocused || highContrast ? 1.5 : 1,
                      ),
                    ),
                    child: TextField(
                      key: const Key('chat-composer'),
                      controller: _controller,
                      focusNode: _composerFocusNode,
                      enabled: !isLoadingHistory,
                      style: const TextStyle(
                        color: AppColors.textMain,
                        fontSize: 14,
                      ),
                      minLines: 1,
                      maxLines: maxLines,
                      textCapitalization: TextCapitalization.sentences,
                      textInputAction: TextInputAction.send,
                      onSubmitted: (_) => _sendMessage(),
                      decoration: InputDecoration(
                        hintText: isLoadingHistory
                            ? 'Memuat riwayat percakapan…'
                            : 'Tulis keluhan Anda…',
                        filled: false,
                        enabledBorder: InputBorder.none,
                        focusedBorder: InputBorder.none,
                        hintStyle: TextStyle(
                          color: highContrast
                              ? AppColors.textMain
                              : AppColors.textSubtle,
                          fontSize: 13,
                        ),
                        border: InputBorder.none,
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                IconButton(
                  tooltip: _isInitializingSpeech
                      ? 'Menyiapkan mikrofon…'
                      : isLoadingHistory
                      ? 'Memuat riwayat percakapan'
                      : isLoading
                      ? 'Tunggu jawaban selesai sebelum memakai suara'
                      : _isListening
                      ? 'Hentikan input suara'
                      : 'Gunakan suara',
                  style: IconButton.styleFrom(
                    backgroundColor: _isListening
                        ? AppColors.rose500
                        : highContrast
                        ? Colors.white
                        : inputBlocked
                        ? AppColors.surfaceSoft
                        : AppColors.sky100,
                    foregroundColor: _isListening
                        ? Colors.white
                        : highContrast
                        ? AppColors.textMain
                        : inputBlocked
                        ? AppColors.textMuted
                        : AppColors.sky500,
                    disabledBackgroundColor: highContrast
                        ? Colors.white
                        : inputBlocked
                        ? AppColors.surfaceSoft
                        : AppColors.sky100,
                    disabledForegroundColor: highContrast
                        ? AppColors.textMain
                        : AppColors.textMuted,
                    side: highContrast
                        ? const BorderSide(
                            color: AppColors.textMain,
                            width: 1.5,
                          )
                        : BorderSide.none,
                    padding: const EdgeInsets.all(10),
                  ),
                  icon: _isInitializingSpeech
                      ? ExcludeSemantics(
                          child: SizedBox.square(
                            dimension: 18,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: highContrast
                                  ? AppColors.textMain
                                  : AppColors.sky500,
                            ),
                          ),
                        )
                      : Icon(
                          _isListening
                              ? Icons.stop_rounded
                              : Icons.mic_none_rounded,
                          size: 20,
                        ),
                  onPressed: inputBlocked || _isInitializingSpeech
                      ? null
                      : _toggleListening,
                ),
                const SizedBox(width: 6),
                ValueListenableBuilder<TextEditingValue>(
                  valueListenable: _controller,
                  builder: (context, value, _) {
                    final canSend =
                        value.text.trim().isNotEmpty && !inputBlocked;
                    return IconButton(
                      tooltip: canSend
                          ? 'Kirim pesan'
                          : isLoadingHistory
                          ? 'Memuat riwayat percakapan'
                          : isLoading
                          ? 'Mengirim pesan'
                          : 'Tulis pesan untuk mengirim',
                      style: IconButton.styleFrom(
                        backgroundColor: canSend
                            ? highContrast
                                  ? AppColors.navy800
                                  : AppColors.sky500
                            : isLoading
                            ? AppColors.navy700
                            : highContrast
                            ? Colors.white
                            : AppColors.sky200,
                        foregroundColor: canSend
                            ? Colors.white
                            : isLoading
                            ? Colors.white
                            : highContrast
                            ? AppColors.textMain
                            : AppColors.textMuted,
                        disabledBackgroundColor: isLoading
                            ? AppColors.navy700
                            : highContrast
                            ? Colors.white
                            : AppColors.sky200,
                        disabledForegroundColor: isLoading
                            ? Colors.white
                            : highContrast
                            ? AppColors.textMain
                            : AppColors.textMuted,
                        side: highContrast
                            ? const BorderSide(
                                color: AppColors.textMain,
                                width: 1.5,
                              )
                            : BorderSide.none,
                        padding: const EdgeInsets.all(12),
                      ),
                      icon: AnimatedSwitcher(
                        duration: MediaQuery.disableAnimationsOf(context)
                            ? Duration.zero
                            : const Duration(milliseconds: 150),
                        transitionBuilder: (child, animation) => FadeTransition(
                          opacity: animation,
                          child: ScaleTransition(
                            scale: animation,
                            child: child,
                          ),
                        ),
                        child: isLoading
                            ? const SizedBox(
                                key: ValueKey('chat-sending-indicator'),
                                width: 18,
                                height: 18,
                                child: ExcludeSemantics(
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2,
                                    color: Colors.white,
                                  ),
                                ),
                              )
                            : const Icon(
                                Icons.send_rounded,
                                key: ValueKey('chat-send-icon'),
                                size: 20,
                              ),
                      ),
                      onPressed: canSend ? _sendMessage : null,
                    );
                  },
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  static final List<String> _knownBpomMedicines = [
    'Paracetamol',
    'Antasida',
    'Captopril',
    'Metformin',
    'Amoxicillin',
    'Cetirizine',
    'Ibuprofen',
    'Oralit',
    'Omeprazole',
    'Amlodipine',
    'Salbutamol',
    'Dexamethasone',
    'Asam Mefenamat',
    'Simvastatin',
    'Ciprofloxacin',
  ];

  List<String> _extractDetectedMedicines(String text) {
    final lower = text.toLowerCase();
    final detected = <String>[];
    for (final med in _knownBpomMedicines) {
      if (lower.contains(med.toLowerCase()) && !detected.contains(med)) {
        detected.add(med);
      }
    }
    return detected;
  }

  Widget _buildMedicineActionCard(String medName) {
    return Container(
      margin: const EdgeInsets.only(top: 6),
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: AppColors.surfacePure,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.sky200),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(
                Icons.medication_rounded,
                size: 16,
                color: AppColors.navy800,
              ),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  'Obat Terdeteksi: $medName (Resmi BPOM)',
                  style: const TextStyle(
                    fontWeight: FontWeight.bold,
                    fontSize: 12,
                    color: AppColors.navy800,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 8,
                    ),
                    side: const BorderSide(color: AppColors.sky300),
                  ),
                  onPressed: () {
                    RadarMedicineSheet.show(
                      context,
                      appState: widget.appState,
                      medicineName: medName,
                    );
                  },
                  icon: const Icon(Icons.location_on_outlined, size: 14),
                  label: const Text(
                    'Cari di Radar Apotek',
                    style: TextStyle(fontSize: 11),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: FilledButton.icon(
                  style: FilledButton.styleFrom(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 8,
                    ),
                    backgroundColor: AppColors.navy800,
                  ),
                  onPressed: () {
                    ReminderSuggestionDialog.show(
                      context,
                      appState: widget.appState,
                      title: 'Minum $medName',
                      type: ReminderType.medication,
                      instructions: 'Sesuai anjuran konsultasi kesehatan',
                      source: ReminderSource.triageChat,
                    );
                  },
                  icon: const Icon(Icons.alarm_add_rounded, size: 14),
                  label: const Text(
                    'Pasang Alarm Obat',
                    style: TextStyle(fontSize: 11),
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Future<void> _completeConsultationAndOpenSoap() async {
    HapticFeedback.mediumImpact();
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Menyintesis percakapan ke lembar Rekam Medis (SOAP)...'),
        duration: Duration(seconds: 1),
      ),
    );
    try {
      await widget.appState.loadSoapPreview();
      widget.appState.setTabIndex(4);
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Gagal membuat SOAP: $e'),
          backgroundColor: AppColors.rose500,
        ),
      );
    }
  }
}
