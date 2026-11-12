import 'dart:async';

import 'package:flutter_tts/flutter_tts.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:speech_to_text/speech_to_text.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/chat_entity.dart';
import '../../domain/entities/reminder_entity.dart';
import '../widgets/clinical_markdown_text.dart';
import '../widgets/reminder_suggestion_dialog.dart';
import '../state/healty_app_state.dart';

class ChatScreen extends StatefulWidget {
  final HealtyAppState appState;

  const ChatScreen({super.key, required this.appState});

  @override
  State<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen> {
  final TextEditingController _controller = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  final SpeechToText _speech = SpeechToText();
  final FlutterTts _tts = FlutterTts();
  bool _speechAvailable = false;
  bool _isListening = false;
  bool _isSpeaking = false;
  String? _speechLocaleId;
  String _voiceDraftPrefix = '';
  String? _speakingText;
  Future<void>? _speechInitialization;
  Future<void>? _ttsInitialization;

  @override
  void initState() {
    super.initState();
    _ttsInitialization = _initializeTts();
    unawaited(_ttsInitialization!);
  }

  @override
  void dispose() {
    unawaited(_speech.cancel());
    unawaited(_tts.stop());
    _controller.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  Future<void> _initializeVoice() async {
    var available = false;
    try {
      available = await _speech.initialize(
        onStatus: (status) {
          if (!mounted) return;
          if (status == 'notListening' || status == 'done') {
            setState(() => _isListening = false);
          }
        },
        onError: (error) {
          if (!mounted) return;
          setState(() => _isListening = false);
          _showVoiceMessage('Input suara berhenti: ${error.errorMsg}');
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
      _tts.setCompletionHandler(() {
        if (!mounted) return;
        setState(() {
          _isSpeaking = false;
          _speakingText = null;
        });
      });
      _tts.setErrorHandler((_) {
        if (!mounted) return;
        setState(() {
          _isSpeaking = false;
          _speakingText = null;
        });
        _showVoiceMessage(
          'Jawaban belum bisa dibacakan oleh mesin suara perangkat.',
        );
      });
    } catch (_) {
      // Mesin TTS boleh tidak tersedia di perangkat tertentu.
    }
  }

  Future<void> _toggleListening() async {
    if (_isListening) {
      await _speech.stop();
      if (mounted) setState(() => _isListening = false);
      return;
    }

    if (!_speechAvailable) {
      _speechInitialization ??= _initializeVoice();
      final pendingInitialization = _speechInitialization;
      if (pendingInitialization != null) {
        await pendingInitialization;
      }
      if (!_speechAvailable) {
        _speechInitialization = _initializeVoice();
        await _speechInitialization!;
      }
    }
    if (!_speechAvailable) {
      _showVoiceMessage(
        'Pengenalan suara tidak tersedia. Pastikan izin mikrofon aktif dan mesin suara perangkat terpasang.',
      );
      return;
    }

    _voiceDraftPrefix = _controller.text.trim();
    try {
      await _speech.listen(
        listenOptions: SpeechListenOptions(
          localeId: _speechLocaleId,
          listenFor: const Duration(seconds: 45),
          pauseFor: const Duration(seconds: 4),
          partialResults: true,
        ),
        onResult: (result) {
          final recognized = result.recognizedWords.trim();
          if (recognized.isEmpty || !mounted) return;
          final prefix = _voiceDraftPrefix.isEmpty ? '' : '$_voiceDraftPrefix ';
          _controller.value = TextEditingValue(
            text: '$prefix$recognized',
            selection: TextSelection.collapsed(
              offset: prefix.length + recognized.length,
            ),
          );
        },
      );
      if (mounted) setState(() => _isListening = true);
    } catch (_) {
      if (mounted) setState(() => _isListening = false);
      _showVoiceMessage('Mikrofon belum bisa digunakan di perangkat ini.');
    }
  }

  Future<void> _speakMessage(String message) async {
    _ttsInitialization ??= _initializeTts();
    final pendingInitialization = _ttsInitialization;
    if (pendingInitialization != null) {
      await pendingInitialization;
    }
    final cleaned = _plainTextForSpeech(message);
    if (cleaned.isEmpty) return;

    if (_isSpeaking && _speakingText == cleaned) {
      await _tts.stop();
      if (mounted) {
        setState(() {
          _isSpeaking = false;
          _speakingText = null;
        });
      }
      return;
    }

    await _tts.stop();
    if (mounted) {
      setState(() {
        _isSpeaking = true;
        _speakingText = cleaned;
      });
    }
    try {
      final result = await _tts.speak(cleaned);
      if (result == 1 || !mounted) return;
      setState(() {
        _isSpeaking = false;
        _speakingText = null;
      });
      _showVoiceMessage('Mesin suara perangkat belum siap digunakan.');
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _isSpeaking = false;
        _speakingText = null;
      });
      _showVoiceMessage('Mesin suara perangkat belum siap digunakan.');
    }
  }

  Future<void> _stopSpeaking() async {
    await _tts.stop();
    if (!mounted) return;
    setState(() {
      _isSpeaking = false;
      _speakingText = null;
    });
  }

  String _plainTextForSpeech(String value) {
    return value
        .replaceAll(RegExp(r'\[([^\]]+)\]\([^)]*\)'), r'$1')
        .replaceAll(RegExp(r'[*_`#>~-]'), ' ')
        .replaceAll(RegExp(r'\s+'), ' ')
        .trim();
  }

  void _showVoiceMessage(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(message, maxLines: 2, overflow: TextOverflow.ellipsis),
          behavior: SnackBarBehavior.floating,
        ),
      );
  }

  Future<void> _sendMessage() async {
    final text = _controller.text.trim();
    if (text.isEmpty ||
        widget.appState.isChatLoading ||
        widget.appState.isLoadingChatHistory) {
      return;
    }
    if (_isListening) {
      await _speech.stop();
      if (mounted) setState(() => _isListening = false);
    }
    _controller.clear();
    HapticFeedback.lightImpact();
    await widget.appState.sendChatMessage(text);
    if (!mounted) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollController.hasClients) {
        _scrollController.animateTo(
          _scrollController.position.maxScrollExtent,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeOutCubic,
        );
      }
    });
  }

  Future<void> _call119() async {
    final uri = Uri.parse('tel:119');
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri);
    }
  }

  Future<void> _openCitationUrl(String url) async {
    final uri = Uri.parse(url);
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.appState,
      builder: (context, _) {
        final messages = widget.appState.chatMessages;
        final isLoading = widget.appState.isChatLoading;
        final isLoadingHistory = widget.appState.isLoadingChatHistory;

        // Pertahankan peringatan sampai sesi ini ditutup.
        final hasEmergency =
            widget.appState.chatSessionIsEmergency ||
            messages.any((message) => message.isEmergency);

        return Scaffold(
          backgroundColor: Colors.transparent,
          resizeToAvoidBottomInset: false,
          appBar: _buildAppBar(),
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
                            _buildGuidelineVerificationBanner(),
                            if (widget.appState.isLoadingChatHistory)
                              const Padding(
                                padding: EdgeInsets.only(top: 10),
                                child: LinearProgressIndicator(),
                              ),
                            if (widget.appState.chatHistoryErrorMessage != null)
                              Padding(
                                padding: const EdgeInsets.only(top: 10),
                                child: Text(
                                  widget.appState.chatHistoryErrorMessage!,
                                  style: AppTypography.caption.copyWith(
                                    color: AppColors.triageYellow,
                                  ),
                                ),
                              ),
                            if (hasEmergency)
                              _buildRedFlagEmergencyNotice(
                                instruction:
                                    widget.appState.chatEmergencyInstruction,
                              ),
                            const SizedBox(height: 12),
                          ],
                        );
                      }
                      final messageIndex = index - 1;
                      if (messageIndex == messages.length && isLoading) {
                        return _buildTypingIndicator();
                      }
                      final msg = messages[messageIndex];
                      return _buildMessageItem(msg);
                    },
                  ),
                ),
                _buildInputArea(
                  isLoading,
                  isLoadingHistory: isLoadingHistory,
                  maxLines: constraints.maxHeight < 360 ? 1 : 4,
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  PreferredSizeWidget _buildAppBar() {
    return AppBar(
      toolbarHeight: 42 + MediaQuery.textScalerOf(context).scale(20),
      backgroundColor: Colors.transparent,
      elevation: 0,
      centerTitle: false,
      title: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Asisten kesehatan',
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: AppTypography.heading2.copyWith(fontSize: 18),
          ),
          const SizedBox(height: 2),
          Text(
            'Ceritakan dengan kata-kata Anda',
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: AppTypography.caption.copyWith(
              color: AppColors.sky500,
              fontSize: 11,
            ),
          ),
        ],
      ),
      actions: [
        IconButton(
          tooltip: 'Panggilan Darurat 119',
          icon: const Icon(
            Icons.emergency_rounded,
            color: AppColors.rose500,
            size: 24,
          ),
          onPressed: _call119,
        ),
        IconButton(
          tooltip: 'Atur Parameter Klinis (Nyeri & Durasi)',
          icon: const Icon(
            Icons.tune_outlined,
            color: AppColors.textMuted,
            size: 22,
          ),
          onPressed: _showClinicalParameters,
        ),
      ],
    );
  }

  Widget _buildGuidelineVerificationBanner() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      decoration: BoxDecoration(
        color: AppColors.kemenkesGreen.withValues(alpha: 0.12),
        border: Border(
          bottom: BorderSide(
            color: AppColors.kemenkesGreen.withValues(alpha: 0.25),
          ),
        ),
      ),
      child: Row(
        children: [
          const Icon(
            Icons.verified_rounded,
            color: AppColors.kemenkesGreen,
            size: 16,
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              'Jawaban AI bersifat informasi, bukan diagnosis dokter.',
              style: AppTypography.caption.copyWith(
                color: AppColors.textBody,
                fontSize: 11,
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildRedFlagEmergencyNotice({String? instruction}) {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppColors.rose500.withValues(alpha: 0.2),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.rose500.withValues(alpha: 0.6)),
      ),
      child: Row(
        children: [
          const Icon(
            Icons.warning_amber_rounded,
            color: AppColors.rose500,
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
                    color: AppColors.rose500,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 0.5,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  instruction?.trim().isNotEmpty == true ? instruction!.trim() : 'Segera hubungi ambulans 119 atau menuju IGD terdekat. Jangan menunda pertolongan.',
                  style: AppTypography.caption.copyWith(
                    color: AppColors.textMain,
                    fontSize: 11,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          ElevatedButton.icon(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.rose500,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(10),
              ),
            ),
            icon: const Icon(Icons.phone_in_talk, size: 16),
            label: const Text(
              '119',
              style: TextStyle(fontWeight: FontWeight.w700),
            ),
            onPressed: _call119,
          ),
        ],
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
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
      decoration: BoxDecoration(
        color: AppColors.surfacePure.withValues(alpha: 0.92),
        border: Border(top: BorderSide(color: AppColors.sky200)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Parameter Klinis Anamnesis:',
                style: AppTypography.caption.copyWith(
                  color: AppColors.sky500,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 3),
              Text(
                'Nyeri ${widget.appState.painScale == null ? 'belum dicatat' : '${widget.appState.painScale}/10'}, durasi ${widget.appState.durationDays == null ? 'belum dicatat' : '${widget.appState.durationDays} hari'}',
                style: AppTypography.caption.copyWith(
                  color: AppColors.textMuted,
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
                  const Text(
                    'Skala nyeri',
                    style: TextStyle(color: AppColors.textMuted, fontSize: 11),
                  ),
                  const Spacer(),
                  Text(
                    widget.appState.painScale == null
                        ? 'Belum dicatat'
                        : '${widget.appState.painScale}/10',
                    style: const TextStyle(
                      color: AppColors.textMain,
                      fontSize: 11,
                    ),
                  ),
                ],
              ),
              Slider(
                value: (widget.appState.painScale ?? 0).toDouble(),
                min: 0,
                max: 10,
                divisions: 10,
                activeColor: (widget.appState.painScale ?? 0) > 6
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
              Row(
                children: [
                  const Expanded(
                    child: Text(
                      'Durasi keluhan',
                      style: TextStyle(
                        color: AppColors.textMuted,
                        fontSize: 11,
                      ),
                    ),
                  ),
                  if (widget.appState.durationDays != null)
                    IconButton(
                      tooltip: 'Kurangi durasi keluhan',
                      visualDensity: VisualDensity.compact,
                      icon: const Icon(
                        Icons.remove_circle_outline,
                        size: 18,
                        color: AppColors.textMuted,
                      ),
                      onPressed: () => widget.appState.setDurationDays(
                        (widget.appState.durationDays! - 1).clamp(0, 365),
                      ),
                    ),
                  Text(
                    widget.appState.durationDays == null
                        ? 'Belum dicatat'
                        : '${widget.appState.durationDays} hari',
                    style: const TextStyle(
                      color: AppColors.textMain,
                      fontWeight: FontWeight.w600,
                      fontSize: 12,
                    ),
                  ),
                  IconButton(
                    tooltip: 'Tambah durasi keluhan',
                    visualDensity: VisualDensity.compact,
                    icon: const Icon(
                      Icons.add_circle_outline,
                      size: 18,
                      color: AppColors.textMuted,
                    ),
                    onPressed: () => widget.appState.setDurationDays(
                      (widget.appState.durationDays ?? 0) + 1,
                    ),
                  ),
                  if (widget.appState.durationDays != null)
                    IconButton(
                      tooltip: 'Hapus durasi keluhan',
                      visualDensity: VisualDensity.compact,
                      icon: const Icon(
                        Icons.close,
                        size: 16,
                        color: AppColors.textMuted,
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

    Color bubbleColor = isAi
        ? AppColors.surfacePure.withValues(alpha: 0.82)
        : AppColors.sky500.withValues(alpha: 0.25);
    Color borderColor = isAi
        ? AppColors.sky200
        : AppColors.sky500.withValues(alpha: 0.5);
    final urgencyColor = switch (msg.urgency) {
      TriageUrgencyLevel.unknown => AppColors.textMuted,
      TriageUrgencyLevel.green => AppColors.triageGreen,
      TriageUrgencyLevel.yellow => AppColors.triageYellow,
      TriageUrgencyLevel.red => AppColors.triageRed,
    };

    if (isEmergency) {
      bubbleColor = AppColors.rose500.withValues(alpha: 0.2);
      borderColor = AppColors.rose500;
    }

    return Align(
      alignment: isAi ? Alignment.centerLeft : Alignment.centerRight,
      child: Container(
        constraints: BoxConstraints(
          maxWidth: MediaQuery.of(context).size.width * 0.84,
        ),
        margin: const EdgeInsets.symmetric(vertical: 6),
        child: FrostedGlassCard(
          borderRadius: BorderRadius.circular(16),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          backgroundColor: bubbleColor,
          borderColor: borderColor,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (isAi) ...[
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      isEmergency
                          ? Icons.warning_rounded
                          : Icons.health_and_safety_rounded,
                      color: isEmergency ? AppColors.rose500 : AppColors.sky500,
                      size: 16,
                    ),
                    const SizedBox(width: 6),
                    Flexible(
                      child: Text(
                        isEmergency ? 'Peringatan darurat' : 'Asisten Healty',
                        style: AppTypography.eyebrow.copyWith(
                          color: isEmergency
                              ? AppColors.rose500
                              : AppColors.sky500,
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color: urgencyColor.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(
                      color: urgencyColor.withValues(alpha: 0.35),
                    ),
                  ),
                  child: Text(
                    msg.isEmergency
                        ? 'KODE MERAH • DARURAT'
                        : msg.urgency.displayName,
                    style: AppTypography.eyebrow.copyWith(
                      color: urgencyColor,
                      fontSize: 9,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
              ],
              ClinicalMarkdownText(
                data: msg.text,
                style: AppTypography.bodyMedium.copyWith(
                  color: AppColors.textBody,
                  height: 1.45,
                ),
              ),
              if (isEmergency &&
                  (msg.emergencyInstruction?.trim().isNotEmpty ?? false)) ...[
                const SizedBox(height: 10),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: AppColors.rose500.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(
                      color: AppColors.rose500.withValues(alpha: 0.5),
                    ),
                  ),
                  child: ClinicalMarkdownText(
                    data: msg.emergencyInstruction!,
                    style: AppTypography.bodyMedium.copyWith(
                      color: AppColors.textBody,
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
                    color: AppColors.textMuted,
                    fontSize: 10,
                  ),
                ),
              ],
              if (isAi) _buildReminderAction(msg),
              if (isAi && msg.text.trim().isNotEmpty)
                Align(
                  alignment: Alignment.centerRight,
                  child: IconButton(
                    tooltip:
                        _isSpeaking &&
                            _speakingText == _plainTextForSpeech(msg.text)
                        ? 'Hentikan suara'
                        : 'Bacakan jawaban',
                    visualDensity: VisualDensity.compact,
                    constraints: const BoxConstraints(
                      minWidth: 48,
                      minHeight: 48,
                    ),
                    padding: EdgeInsets.zero,
                    icon: Icon(
                      _isSpeaking &&
                              _speakingText == _plainTextForSpeech(msg.text)
                          ? Icons.stop_circle_outlined
                          : Icons.volume_up_outlined,
                      color: AppColors.sky500,
                      size: 20,
                    ),
                    onPressed: () =>
                        _isSpeaking &&
                            _speakingText == _plainTextForSpeech(msg.text)
                        ? _stopSpeaking()
                        : _speakMessage(msg.text),
                  ),
                ),
              if (msg.citations.isNotEmpty) ...[
                const SizedBox(height: 12),
                Wrap(
                  spacing: 6,
                  runSpacing: 4,
                  children: msg.citations.map((c) {
                    return InkWell(
                      onTap: () => _openCitationUrl(c.sourceUrl),
                      child: Container(
                        constraints: BoxConstraints(
                          maxWidth: MediaQuery.of(context).size.width * 0.72,
                        ),
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 4,
                        ),
                        decoration: BoxDecoration(
                          color: AppColors.sky500.withValues(alpha: 0.15),
                          borderRadius: BorderRadius.circular(6),
                          border: Border.all(
                            color: AppColors.sky500.withValues(alpha: 0.3),
                          ),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(
                              Icons.bookmark_outline_rounded,
                              color: AppColors.sky500,
                              size: 12,
                            ),
                            const SizedBox(width: 4),
                            Flexible(
                              child: Text(
                                c.formatted,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: AppTypography.caption.copyWith(
                                  color: AppColors.sky500,
                                  fontSize: 10,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    );
                  }).toList(),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildReminderAction(ChatMessageEntity msg) {
    if (!msg.isAi) return const SizedBox.shrink();
    final lower = msg.text.toLowerCase();
    final hasMedHint = lower.contains('obat') ||
        lower.contains('tablet') ||
        lower.contains('parasetamol') ||
        lower.contains('diminum') ||
        lower.contains('kapsul') ||
        lower.contains('sirup') ||
        lower.contains('dosis');

    if (!hasMedHint) return const SizedBox.shrink();

    return Padding(
      padding: const EdgeInsets.only(top: 8, bottom: 4),
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: () {
          ReminderSuggestionDialog.show(
            context,
            appState: widget.appState,
            title: 'Pengingat Minum Obat',
            type: ReminderType.medication,
            instructions: 'Sesuai instruksi konsultasi AI',
            defaultTimes: const ['07:00', '13:00', '19:00'],
            source: ReminderSource.triageChat,
          );
        },
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
          decoration: BoxDecoration(
            color: AppColors.sky500.withValues(alpha: 0.12),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: AppColors.sky400.withValues(alpha: 0.4)),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.alarm_add_rounded, size: 16, color: AppColors.navy800),
              const SizedBox(width: 6),
              Text(
                'Pasang Pengingat Minum Obat',
                style: AppTypography.caption.copyWith(
                  fontWeight: FontWeight.w700,
                  color: AppColors.navy800,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildTypingIndicator() {
    return Align(
      alignment: Alignment.centerLeft,
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxWidth: MediaQuery.of(context).size.width * 0.78,
        ),
        child: Container(
          margin: const EdgeInsets.symmetric(vertical: 6),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          decoration: BoxDecoration(
            color: AppColors.surfacePure.withValues(alpha: 0.76),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: AppColors.sky200),
          ),
          child: Row(
            children: [
              const SizedBox(
                width: 14,
                height: 14,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: AppColors.sky500,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  'Menelusuri panduan klinis dan triase...',
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: AppTypography.caption.copyWith(
                    color: AppColors.textMuted,
                    fontSize: 11,
                    fontStyle: FontStyle.italic,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildInputArea(
    bool isLoading, {
    required bool isLoadingHistory,
    int maxLines = 4,
  }) {
    final inputBlocked = isLoading || isLoadingHistory;
    return SafeArea(
      top: false,
      child: Container(
        padding: const EdgeInsets.fromLTRB(16, 10, 16, 8),
        decoration: BoxDecoration(
          color: AppColors.surfacePure.withValues(alpha: 0.94),
          border: Border(top: BorderSide(color: AppColors.sky200)),
        ),
        child: Row(
          children: [
            Expanded(
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                decoration: BoxDecoration(
                  color: AppColors.sky100,
                  borderRadius: BorderRadius.circular(24),
                  border: Border.all(color: AppColors.sky200),
                ),
                child: TextField(
                  controller: _controller,
                  style: const TextStyle(
                    color: AppColors.textMain,
                    fontSize: 14,
                  ),
                  minLines: 1,
                  maxLines: maxLines,
                  textInputAction: TextInputAction.send,
                  onSubmitted: (_) => _sendMessage(),
                  decoration: InputDecoration(
                    hintText: 'Tulis keluhan Anda…',
                    filled: false,
                    enabledBorder: InputBorder.none,
                    focusedBorder: InputBorder.none,
                    hintStyle: TextStyle(
                      color: AppColors.textSubtle,
                      fontSize: 13,
                    ),
                    border: InputBorder.none,
                  ),
                ),
              ),
            ),
            const SizedBox(width: 8),
            IconButton(
              tooltip: isLoadingHistory
                  ? 'Memuat riwayat percakapan'
                  : _isListening
                  ? 'Hentikan input suara'
                  : 'Gunakan suara',
              style: IconButton.styleFrom(
                backgroundColor: _isListening
                    ? AppColors.rose500
                    : AppColors.sky100,
                foregroundColor: _isListening ? Colors.white : AppColors.sky500,
                padding: const EdgeInsets.all(10),
              ),
              icon: Icon(
                _isListening ? Icons.stop_rounded : Icons.mic_none_rounded,
                size: 20,
              ),
              onPressed: inputBlocked ? null : _toggleListening,
            ),
            const SizedBox(width: 6),
            IconButton(
              tooltip: 'Kirim pesan',
              style: IconButton.styleFrom(
                backgroundColor: AppColors.sky500,
                foregroundColor: Colors.white,
                padding: const EdgeInsets.all(12),
              ),
              icon: isLoading
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: Colors.white,
                      ),
                    )
                  : const Icon(Icons.send_rounded, size: 20),
              onPressed: inputBlocked ? null : _sendMessage,
            ),
          ],
        ),
      ),
    );
  }
}
