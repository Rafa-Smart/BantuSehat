import 'package:flutter/material.dart';

import 'app_colors.dart';

class AppDecorations {
  // Near-white backdrop keeps the glass treatment visible without a heavy
  // gradient or a dark dashboard feel.
  static const BoxDecoration canvasBackdrop = BoxDecoration(
    gradient: LinearGradient(
      begin: Alignment.topCenter,
      end: Alignment.bottomCenter,
      colors: [AppColors.canvasGradStart, AppColors.canvasGradEnd],
    ),
  );

  // Double-Bezel Outer Enclosure (Machine-precision hardware shell)
  static BoxDecoration doubleBezelOuter({double radius = 32.0}) =>
      BoxDecoration(
        color: const Color(0x0D2A8F98),
        borderRadius: BorderRadius.circular(radius),
        border: Border.all(
          color: Colors.white.withValues(alpha: 0.86),
          width: 1.0,
        ),
      );

  // Inner Core Glass Surface (True Optical Frosted Glass)
  static BoxDecoration glassInner({
    double radius = 28.0,
    Color? fillColor,
    bool showShadow = true,
  }) => BoxDecoration(
    color: fillColor ?? Colors.white.withValues(alpha: 0.68),
    borderRadius: BorderRadius.circular(radius),
    border: Border.all(color: Colors.white.withValues(alpha: 0.92), width: 1.2),
    boxShadow: showShadow
        ? const [
            BoxShadow(
              color: Color(0x172A5660),
              blurRadius: 24.0,
              offset: Offset(0, 10),
            ),
          ]
        : null,
  );

  // Dense Glass for Modals & Interactive Sheets
  static BoxDecoration glassDense({double radius = 28.0}) => BoxDecoration(
    color: Colors.white.withValues(alpha: 0.82),
    borderRadius: BorderRadius.circular(radius),
    border: Border.all(color: Colors.white.withValues(alpha: 0.96), width: 1.2),
    boxShadow: const [
      BoxShadow(
        color: Color(0x202A5660),
        blurRadius: 36.0,
        offset: Offset(0, 14),
      ),
    ],
  );

  // Eyebrow Tag Pill Decoration
  static BoxDecoration eyebrowPill = BoxDecoration(
    color: AppColors.sky300.withValues(alpha: 0.45),
    borderRadius: BorderRadius.circular(999.0),
    border: Border.all(
      color: AppColors.sky500.withValues(alpha: 0.35),
      width: 1.0,
    ),
  );

  // Floating Glass Bottom Navigation Dock
  static BoxDecoration floatingDock = BoxDecoration(
    color: Colors.white.withValues(alpha: 0.82),
    borderRadius: BorderRadius.circular(999.0),
    border: Border.all(color: Colors.white.withValues(alpha: 0.96), width: 1.2),
    boxShadow: const [
      BoxShadow(
        color: Color(0x242A5660),
        blurRadius: 32.0,
        offset: Offset(0, 12),
      ),
    ],
  );
}
