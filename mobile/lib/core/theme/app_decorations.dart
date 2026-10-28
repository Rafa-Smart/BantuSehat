import 'dart:ui';
import 'package:flutter/material.dart';
import 'app_colors.dart';

class AppDecorations {
  // Studio Radial/Linear Backdrop
  static const BoxDecoration canvasBackdrop = BoxDecoration(
    gradient: LinearGradient(
      begin: Alignment.topCenter,
      end: Alignment.bottomCenter,
      colors: [AppColors.canvasGradStart, AppColors.canvasGradEnd],
    ),
  );

  // Double-Bezel Outer Enclosure (Machine-precision hardware shell)
  static BoxDecoration doubleBezelOuter({double radius = 32.0}) => BoxDecoration(
        color: const Color(0x0A082838),
        borderRadius: BorderRadius.circular(radius),
        border: Border.all(
          color: Colors.white.withOpacity(0.65),
          width: 1.0,
        ),
      );

  // Inner Core Glass Surface (True Optical Frosted Glass)
  static BoxDecoration glassInner({
    double radius = 28.0,
    Color? fillColor,
    bool showShadow = true,
  }) =>
      BoxDecoration(
        color: fillColor ?? Colors.white.withOpacity(0.40),
        borderRadius: BorderRadius.circular(radius),
        border: Border.all(
          color: Colors.white.withOpacity(0.75),
          width: 1.2,
        ),
        boxShadow: showShadow
            ? const [
                BoxShadow(
                  color: Color(0x12082838),
                  blurRadius: 24.0,
                  offset: Offset(0, 10),
                ),
              ]
            : null,
      );

  // Dense Glass for Modals & Interactive Sheets
  static BoxDecoration glassDense({double radius = 28.0}) => BoxDecoration(
        color: Colors.white.withOpacity(0.72),
        borderRadius: BorderRadius.circular(radius),
        border: Border.all(
          color: Colors.white.withOpacity(0.85),
          width: 1.2,
        ),
        boxShadow: const [
          BoxShadow(
            color: Color(0x1A082838),
            blurRadius: 36.0,
            offset: Offset(0, 14),
          ),
        ],
      );

  // Eyebrow Tag Pill Decoration
  static BoxDecoration eyebrowPill = BoxDecoration(
    color: AppColors.sky300.withOpacity(0.45),
    borderRadius: BorderRadius.circular(999.0),
    border: Border.all(
      color: AppColors.sky500.withOpacity(0.35),
      width: 1.0,
    ),
  );

  // Floating Glass Bottom Navigation Dock
  static BoxDecoration floatingDock = BoxDecoration(
    color: Colors.white.withOpacity(0.70),
    borderRadius: BorderRadius.circular(999.0),
    border: Border.all(
      color: Colors.white.withOpacity(0.85),
      width: 1.2,
    ),
    boxShadow: const [
      BoxShadow(
        color: Color(0x20082838),
        blurRadius: 32.0,
        offset: Offset(0, 12),
      ),
    ],
  );
}
