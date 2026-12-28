part of 'chat_screen.dart';

extension _ChatComposer on _ChatScreenState {
  /// Chip atribusi rujukan klinis (setara web): tampil selama draf terisi.

  /// Tombol "Konteks SOAP" di kanan atas chat; menampilkan jumlah catatan yang dibaca AI.
  Widget _buildSoapContextButton({required bool disabled}) {
    final groups = _soapGroups;
    return ListenableBuilder(
      listenable: Listenable.merge([?groups, widget.appState]),
      builder: (context, _) {
        final covered = coveredSoapRecordIds(
          groups: groups?.groups ?? const [],
          groupIds: widget.appState.chatSoapGroupIds,
          recordIds: widget.appState.chatSoapRecordIds,
        ).length;
        return ChatActionPill(
          key: const Key('chat-soap-context-button'),
          onPressed: disabled || groups == null ? null : _openSoapContext,
          icon: Icons.library_books_outlined,
          expand: true,
          label: covered > 0 ? 'Konteks SOAP · $covered' : 'Konteks SOAP',
        );
      },
    );
  }

  /// Simpan percakapan aktif ke catatan SOAP (lembar yang sama dengan tombol Simpan ke SOAP).
  Future<void> _saveConversationToSoap() => showSaveToSoapSheet(
    context,
    sources: SoapSources(consultationId: widget.appState.consultationId),
    onSaved: widget.appState.linkSoapRecordToJourney,
    onOpenRecord: (id) => openSavedSoapInApp(context, widget.appState, id),
  );

  /// Buka lembar pilihan grup dan catatan SOAP; daftar dimuat ulang setiap dibuka.
  Future<void> _openSoapContext() async {
    final groups = _soapGroups;
    if (groups == null) return;
    unawaited(groups.load());
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      builder: (sheetContext) => ListenableBuilder(
        listenable: Listenable.merge([groups, widget.appState]),
        builder: (context, _) => ChatSoapContextSheet(
          groups: groups.groups,
          ungrouped: groups.ungrouped,
          selectedGroupIds: widget.appState.chatSoapGroupIds,
          selectedRecordIds: widget.appState.chatSoapRecordIds,
          loading: groups.loading,
          error: groups.error,
          onToggleGroup: widget.appState.toggleChatSoapGroup,
          onToggleRecord: widget.appState.toggleChatSoapRecord,
          onClear: widget.appState.clearChatSoapSelection,
          onDone: () => Navigator.pop(sheetContext),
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
    final highContrast = MediaQuery.highContrastOf(context);
    final composerFocused = _composerFocusNode.hasFocus;
    return SafeArea(
      top: false,
      child: Container(
        padding: const EdgeInsets.fromLTRB(16, 10, 16, 8),
        decoration: const BoxDecoration(color: Colors.white),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            _buildResultContextChip(),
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
                              child: SkeletonAction(),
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
                      borderRadius: BorderRadius.circular(26),
                      boxShadow: highContrast
                          ? const []
                          : const [
                              BoxShadow(
                                color: Color(0x140F172A),
                                blurRadius: 12,
                                offset: Offset(0, 2),
                              ),
                            ],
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
                        fontSize: 16,
                        height: 1.4,
                      ),
                      minLines: 1,
                      maxLines: maxLines,
                      maxLength: chatMessageMaxLength,
                      buildCounter: (
                        _, {
                        required currentLength,
                        required isFocused,
                        maxLength,
                      }) => null,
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
                          fontSize: 15,
                        ),
                        contentPadding: const EdgeInsets.symmetric(
                          vertical: 14,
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
                            child: SkeletonAction(),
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
                                  child: SkeletonAction(inverse: true),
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
}
