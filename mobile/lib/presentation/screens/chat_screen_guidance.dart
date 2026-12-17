part of 'chat_screen.dart';

extension _ChatGuidance on _ChatScreenState {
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

  /// Satu baris keterangan kecil; tidak perlu kotak besar di setiap layar.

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
}
