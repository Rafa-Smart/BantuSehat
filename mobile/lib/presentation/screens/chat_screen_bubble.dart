part of 'chat_screen.dart';

extension _ChatBubbleView on _ChatScreenState {
  Widget _buildMessageItem(
    ChatMessageEntity msg, {
    String precedingQuestion = '',
  }) {
    final isAi = msg.isAi;
    final isEmergency = msg.isEmergency;
    final isError = msg.isError;
    final isWelcomeMessage = msg.id.startsWith('welcome-');
    final highContrast = MediaQuery.highContrastOf(context);
    final isMessageSpeaking = _isSpeaking && _speakingMessageId == msg.id;
    // Jawaban baru dari server tampil bertahap; tindakan lanjutan menunggu teks selesai.
    final isRevealing =
        isAi && !isError && widget.appState.revealingMessageId == msg.id;

    // Balasan AI tampil sebagai teks biasa; hanya pesan pengguna dan status
    // khusus (error, darurat) yang memakai kotak.
    final isPlainAi = isAi && !isError && !isEmergency && !highContrast;
    Color bubbleColor = isError && !highContrast
        ? AppColors.amber500.withValues(alpha: 0.12)
        : isPlainAi
        ? Colors.transparent
        : isAi
        ? Colors.white
        : AppColors.navy800;
    Color borderColor = isPlainAi
        ? Colors.transparent
        : isAi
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

    final bubble = Align(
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
          padding: isPlainAi
              ? const EdgeInsets.fromLTRB(2, 2, 2, 2)
              : const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          backgroundColor: bubbleColor,
          borderColor: borderColor,
          borderWidth: highContrast ? 1.5 : 1,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (isAi && (isError || isEmergency)) ...[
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
                if (!isWelcomeMessage &&
                    !isError &&
                    _showsUrgencyPill(msg)) ...[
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
                          ? 'DARURAT (KODE MERAH)'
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
              RevealingText(
                text: msg.text,
                animate: isRevealing,
                onDone: isRevealing ? () => _onRevealDone(msg) : null,
                builder: (context, visibleText) => ClinicalMarkdownText(
                  data: visibleText,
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
              ),
              if (!isRevealing &&
                  isEmergency &&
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
              if (!isRevealing &&
                  isAi &&
                  msg.conversationPersisted == false) ...[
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
              if (!isRevealing && isAi && !isError) _buildReminderDrafts(msg),
              if (!isRevealing) _buildRecommendAction(msg, precedingQuestion),
              if (!isRevealing &&
                  isAi &&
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
    final messageBubble = isPlainAi
        ? Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const _AssistantAvatar(),
              const SizedBox(width: 10),
              Expanded(child: bubble),
            ],
          )
        : bubble;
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

  /// Pill urgensi hanya untuk kuning/merah atau darurat; hijau tidak perlu label.

  /// Teks jawaban selesai tampil: lepaskan status reveal, gulir, dan buka popup pengingat
  /// bila jawaban membawa draf (form yang sama dengan halaman Pengingat).
  void _onRevealDone(ChatMessageEntity msg) {
    widget.appState.finishReveal();
    if (!mounted) return;
    _scrollToLatestMessage();
    if (msg.reminderDrafts.isEmpty) return;
    unawaited(
      openChatReminderForm(
        context,
        appState: widget.appState,
        draft: msg.reminderDrafts.first,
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
                  if (widget.appState.activeThinkingSteps.isEmpty)
                    Row(
                      children: [
                        SizedBox(
                          width: 14,
                          height: 14,
                          child: SkeletonAction(),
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
}

class _AssistantAvatar extends StatelessWidget {
  const _AssistantAvatar();

  @override
  Widget build(BuildContext context) => Container(
    width: 28,
    height: 28,
    padding: const EdgeInsets.all(4),
    decoration: BoxDecoration(
      color: AppColors.sky100,
      shape: BoxShape.circle,
      border: Border.all(color: AppColors.sky200),
    ),
    child: const BrandMark(size: 20),
  );
}
