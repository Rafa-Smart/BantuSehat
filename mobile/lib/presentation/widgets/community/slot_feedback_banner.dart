import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';

/// Hasil tindakan jadwal yang ditampilkan di dalam lembar kalender
/// (SnackBar tertutup oleh lembar modal).
class SlotFeedback {
  final String text;
  final bool isError;

  const SlotFeedback(this.text, {this.isError = false});
}

class SlotFeedbackBanner extends StatelessWidget {
  final SlotFeedback feedback;

  const SlotFeedbackBanner({super.key, required this.feedback});

  @override
  Widget build(BuildContext context) {
    final color = feedback.isError ? AppColors.rose600 : AppColors.triageGreen;
    return Semantics(
      liveRegion: true,
      child: Container(
        width: double.infinity,
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: color.withValues(alpha: 0.12),
          borderRadius: BorderRadius.circular(12),
        ),
        child: Text(
          feedback.text,
          style: AppTypography.bodySmall.copyWith(
            color: color,
            fontWeight: FontWeight.w700,
          ),
        ),
      ),
    );
  }
}
