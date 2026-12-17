part of 'chat_screen.dart';

extension _ChatMessageActions on _ChatScreenState {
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
}

// Daftar obat umum (BPOM) untuk deteksi nama obat di balasan AI.
final List<String> _knownBpomMedicines = [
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
