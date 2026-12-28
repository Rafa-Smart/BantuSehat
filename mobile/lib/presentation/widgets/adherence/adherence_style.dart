import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../domain/entities/adherence_analytics_entity.dart';

/// Warna dan garis kartu statistik kepatuhan; satu tempat untuk mode kontras tinggi.
class AdherenceStyle {
  const AdherenceStyle._(this.highContrast);

  factory AdherenceStyle.of(BuildContext context) =>
      AdherenceStyle._(MediaQuery.highContrastOf(context));

  final bool highContrast;

  Color get muted => highContrast ? AppColors.textMain : AppColors.textMuted;
  Color get border => highContrast ? AppColors.textMain : AppColors.sky200;
  double get borderWidth => highContrast ? 1.5 : 1;
  Color get panel => highContrast ? Colors.white : AppColors.canvasBg;

  BoxDecoration panelDecoration({double radius = 16}) => BoxDecoration(
    color: panel,
    borderRadius: BorderRadius.circular(radius),
    border: Border.all(color: border, width: borderWidth),
  );

  Color gradeColor(AdherenceGrade grade) {
    if (highContrast) return AppColors.textMain;
    return switch (grade) {
      AdherenceGrade.excellent => AppColors.triageGreen,
      AdherenceGrade.good => AppColors.navy800,
      AdherenceGrade.needsAttention => AppColors.triageRed,
      AdherenceGrade.noData => AppColors.textMuted,
    };
  }
}
