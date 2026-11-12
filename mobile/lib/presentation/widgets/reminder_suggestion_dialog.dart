import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../domain/entities/reminder_entity.dart';
import '../state/healty_app_state.dart';

class ReminderSuggestionDialog extends StatefulWidget {
  final HealtyAppState appState;
  final String title;
  final ReminderType type;
  final String? instructions;
  final List<String> defaultTimes;
  final ReminderSource source;

  const ReminderSuggestionDialog({
    super.key,
    required this.appState,
    required this.title,
    required this.type,
    this.instructions,
    required this.defaultTimes,
    required this.source,
  });

  static Future<bool?> show(
    BuildContext context, {
    required HealtyAppState appState,
    required String title,
    required ReminderType type,
    String? instructions,
    required List<String> defaultTimes,
    required ReminderSource source,
  }) {
    return showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => ReminderSuggestionDialog(
        appState: appState,
        title: title,
        type: type,
        instructions: instructions,
        defaultTimes: defaultTimes,
        source: source,
      ),
    );
  }

  @override
  State<ReminderSuggestionDialog> createState() => _ReminderSuggestionDialogState();
}

class _ReminderSuggestionDialogState extends State<ReminderSuggestionDialog> {
  late List<String> _times;
  bool _isSaving = false;

  @override
  void initState() {
    super.initState();
    _times = List.from(widget.defaultTimes);
  }

  Future<void> _saveReminder() async {
    setState(() => _isSaving = true);
    final id = 'rem_${DateTime.now().millisecondsSinceEpoch}';

    if (widget.type == ReminderType.medication) {
      await widget.appState.addMedicationReminder(
        id: id,
        medicineName: widget.title,
        dosageInstructions: widget.instructions,
        scheduledTimes: _times,
        source: widget.source,
      );
    } else {
      await widget.appState.addWoundCareReminder(
        id: id,
        woundTitle: widget.title,
        instructions: widget.instructions,
        scheduledTimes: _times,
        source: widget.source,
      );
    }

    if (!mounted) return;
    setState(() => _isSaving = false);
    Navigator.of(context).pop(true);

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('✓ Alarm pengingat "${widget.title}" aktif di Android.'),
        backgroundColor: AppColors.navy800,
        behavior: SnackBarBehavior.floating,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        child: Container(
          padding: const EdgeInsets.all(24),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(28),
            boxShadow: const [
              BoxShadow(
                color: Color(0x18155365),
                blurRadius: 32,
                offset: Offset(0, 8),
              ),
            ],
          ),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
              Row(
                children: [
                  Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      color: AppColors.sky200,
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Icon(
                      widget.type == ReminderType.medication
                          ? Icons.medication_liquid_rounded
                          : Icons.healing_rounded,
                      color: AppColors.navy800,
                      size: 24,
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Pasang Pengingat 1-Tap',
                          style: AppTypography.titleMedium.copyWith(
                            fontWeight: FontWeight.w700,
                            color: AppColors.navy800,
                          ),
                        ),
                        Text(
                          'Saran otomatis dari hasil konsultasi AI',
                          style: AppTypography.caption.copyWith(
                            color: AppColors.textMuted,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 18),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: AppColors.canvasBg,
                  borderRadius: BorderRadius.circular(18),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      widget.title,
                      style: AppTypography.headlineMedium.copyWith(
                        fontSize: 18,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    if (widget.instructions != null &&
                        widget.instructions!.isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Text(
                        widget.instructions!,
                        style: AppTypography.bodySmall.copyWith(
                          color: AppColors.textBody,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 18),
              Text(
                'Jam Alarm Android yang Disarankan:',
                style: AppTypography.bodyMedium.copyWith(
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 10),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: _times.map((time) {
                  return Chip(
                    label: Text(
                      time,
                      style: AppTypography.bodyMedium.copyWith(
                        fontWeight: FontWeight.w700,
                        color: AppColors.navy800,
                      ),
                    ),
                    backgroundColor: AppColors.sky200,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                    side: BorderSide.none,
                  );
                }).toList(),
              ),
              const SizedBox(height: 24),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: _isSaving ? null : () => Navigator.of(context).pop(false),
                      style: OutlinedButton.styleFrom(
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16),
                        ),
                        side: const BorderSide(color: AppColors.sky300),
                      ),
                      child: Text(
                        'Nanti Saja',
                        style: AppTypography.button.copyWith(
                          color: AppColors.textMuted,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    flex: 2,
                    child: ElevatedButton(
                      onPressed: _isSaving ? null : _saveReminder,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.navy800,
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16),
                        ),
                        elevation: 0,
                      ),
                      child: _isSaving
                          ? const SizedBox(
                              width: 20,
                              height: 20,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: Colors.white,
                              ),
                            )
                          : FittedBox(
                              fit: BoxFit.scaleDown,
                              child: Text(
                                '✓ Pasang Alarm Android',
                                style: AppTypography.button.copyWith(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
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
  );
}
}
