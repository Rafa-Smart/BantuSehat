part of 'chat_screen.dart';

extension _ChatMessageActions on _ChatScreenState {
  /// Pertanyaan pengguna yang mendahului jawaban ini; dasar permintaan rekomendasi obat.
  String _precedingQuestion(List<ChatMessageEntity> messages, int index) {
    for (var i = index - 1; i >= 0; i--) {
      if (!messages[i].isAi) return messages[i].text;
    }
    return '';
  }

  Widget _buildRecommendAction(ChatMessageEntity msg, String question) {
    if (question.trim().length < 3 ||
        !canRecommendMedicine(
          msg,
          featureEnabled: kMedicineRecommendationEnabled,
        )) {
      return const SizedBox.shrink();
    }
    return Padding(
      padding: const EdgeInsets.only(top: 8),
      child: OutlinedButton.icon(
        style: OutlinedButton.styleFrom(minimumSize: const Size(0, 44)),
        onPressed: () => MedicineRecommendationSheet.show(
          context,
          appState: widget.appState,
          question: question,
          onRemind: (name) => ReminderSuggestionDialog.show(
            context,
            appState: widget.appState,
            title: name,
            type: ReminderType.medication,
            source: ReminderSource.triageChat,
          ),
        ),
        icon: const Icon(Icons.medication_outlined, size: 16),
        label: const Text('Rekomendasi obat', style: TextStyle(fontSize: 12)),
      ),
    );
  }

  Widget _buildReminderDrafts(ChatMessageEntity msg) {
    if (!msg.isAi || msg.isError || msg.reminderDrafts.isEmpty) {
      return const SizedBox.shrink();
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (final draft in msg.reminderDrafts) _buildReminderDraftCard(draft),
        const Padding(
          padding: EdgeInsets.only(top: 4, bottom: 4),
          child: Text(
            'Draf ini belum tersimpan. Anda memeriksa nama obat dan jam minum sebelum menyimpan.',
            style: TextStyle(fontSize: 11, color: AppColors.textMuted),
          ),
        ),
      ],
    );
  }

  Widget _buildReminderDraftCard(ChatReminderDraft draft) {
    final timesLabel = draft.times.isEmpty
        ? 'belum dipilih'
        : draft.times.join(', ');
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
          Text(
            draft.title,
            style: const TextStyle(
              fontWeight: FontWeight.bold,
              fontSize: 12,
              color: AppColors.navy800,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            'Jam minum: $timesLabel',
            style: const TextStyle(fontSize: 11, color: AppColors.textBody),
          ),
          for (final code in draft.missing)
            Text(
              _reminderDraftIssueLabel(code),
              style: const TextStyle(fontSize: 11, color: AppColors.amber500),
            ),
          const SizedBox(height: 8),
          SizedBox(
            width: double.infinity,
            child: FilledButton.icon(
              style: FilledButton.styleFrom(
                minimumSize: const Size(0, 48),
                backgroundColor: AppColors.navy800,
              ),
              onPressed: () {
                ReminderSuggestionDialog.show(
                  context,
                  appState: widget.appState,
                  title: draft.title,
                  type: ReminderType.medication,
                  initialTimes: draft.times,
                  source: ReminderSource.triageChat,
                );
              },
              icon: const Icon(Icons.alarm_add_rounded, size: 16),
              label: const Text(
                'Periksa & simpan pengingat',
                style: TextStyle(fontSize: 12),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSuggestedActionChip(
    ChatSuggestedAction action, {
    required bool enabled,
  }) {
    final (
      Color background,
      Color foreground,
      Color border,
    ) = switch (action.tone) {
      ChatSuggestedActionTone.danger => (
        AppColors.rose600,
        Colors.white,
        AppColors.rose600,
      ),
      ChatSuggestedActionTone.primary => (
        AppColors.sky100,
        AppColors.navy800,
        AppColors.sky200,
      ),
      ChatSuggestedActionTone.secondary => (
        AppColors.surfacePure,
        AppColors.textMain,
        AppColors.sky200,
      ),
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
          MaterialPageRoute(
            builder: (_) => ReminderScreen(
              appState: state,
              prefillTitle: destination.reminderTitle,
              prefillDosage: destination.reminderDosage,
            ),
          ),
        );
      case AppSection.screening:
        final recordId = destination.screeningRecordId;
        if (recordId != null) {
          openScreeningRecordResult(context, state, recordId);
          return;
        }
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
          MaterialPageRoute(
            builder: (_) => EmergencySosScreen(appState: state),
          ),
        );
    }
  }
}

String _reminderDraftIssueLabel(String code) => switch (code) {
  'medicine_not_in_catalog' =>
    'Nama obat tidak ditemukan di katalog BPOM. Periksa ejaannya.',
  'catalog_unavailable' =>
    'Katalog BPOM sedang tidak tersedia. Isi nama obat secara manual.',
  'times' => 'Jam minum belum disebutkan. Pilih jam di popup.',
  'time_period' =>
    'Jam belum jelas pagi, siang, sore, atau malam. Pilih jam di popup.',
  _ => 'Periksa kembali isian pengingat ini.',
};
