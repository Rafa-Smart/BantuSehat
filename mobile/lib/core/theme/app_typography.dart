import 'package:flutter/material.dart';

import 'app_colors.dart';

class AppTypography {
  static const String _fontFamily = 'Healty Sans';

  static TextTheme get textTheme => const TextTheme()
      .apply(
        fontFamily: _fontFamily,
        bodyColor: AppColors.textBody,
        displayColor: AppColors.textMain,
      )
      .copyWith(
        displayLarge: displayLarge,
        displayMedium: displayMedium,
        headlineMedium: headlineMedium,
        titleLarge: titleLarge,
        titleMedium: titleMedium,
        bodyLarge: bodyLarge,
        bodyMedium: bodyMedium,
        bodySmall: bodySmall,
        labelSmall: caption,
      );

  static TextStyle get displayLarge => TextStyle(
    fontFamily: _fontFamily,
    fontSize: 30.0,
    fontWeight: FontWeight.w800,
    color: AppColors.textMain,
    letterSpacing: -0.5,
  );

  static TextStyle get displayMedium => TextStyle(
    fontFamily: _fontFamily,
    fontSize: 24.0,
    fontWeight: FontWeight.w700,
    color: AppColors.textMain,
    letterSpacing: -0.3,
  );

  static TextStyle get headlineMedium => TextStyle(
    fontFamily: _fontFamily,
    fontSize: 20.0,
    fontWeight: FontWeight.w700,
    color: AppColors.textMain,
  );

  static TextStyle get titleLarge => TextStyle(
    fontFamily: _fontFamily,
    fontSize: 18.0,
    fontWeight: FontWeight.w700,
    color: AppColors.textMain,
  );

  static TextStyle get heading2 => titleLarge;

  static TextStyle get titleMedium => TextStyle(
    fontFamily: _fontFamily,
    fontSize: 15.0,
    fontWeight: FontWeight.w600,
    color: AppColors.textMain,
  );

  static TextStyle get bodyLarge => TextStyle(
    fontFamily: _fontFamily,
    fontSize: 14.0,
    fontWeight: FontWeight.w500,
    color: AppColors.textBody,
    height: 1.45,
  );

  static TextStyle get bodyMedium => TextStyle(
    fontFamily: _fontFamily,
    fontSize: 13.0,
    fontWeight: FontWeight.w400,
    color: AppColors.textBody,
    height: 1.4,
  );

  static TextStyle get bodySmall => TextStyle(
    fontFamily: _fontFamily,
    fontSize: 12.5,
    fontWeight: FontWeight.w400,
    color: AppColors.textMuted,
  );

  static TextStyle get caption => TextStyle(
    fontFamily: _fontFamily,
    fontSize: 12.0,
    fontWeight: FontWeight.w500,
    color: AppColors.textMuted,
  );

  static TextStyle get button => TextStyle(
    fontFamily: _fontFamily,
    fontSize: 14.0,
    fontWeight: FontWeight.w600,
    color: Colors.white,
  );

  static TextStyle get eyebrow => TextStyle(
    fontFamily: _fontFamily,
    fontSize: 12.0,
    fontWeight: FontWeight.w700,
    letterSpacing: 0.7,
    color: AppColors.sky500,
  );

  // Compact labels stay readable at common display scales.
  static TextStyle get eyebrowTag => TextStyle(
    fontFamily: _fontFamily,
    fontSize: 12.0,
    fontWeight: FontWeight.w700,
    color: AppColors.sky600,
    letterSpacing: 1.0,
  );
}
