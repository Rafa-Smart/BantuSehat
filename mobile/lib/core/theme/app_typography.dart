import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'app_colors.dart';

class AppTypography {
  static TextStyle get displayLarge => GoogleFonts.plusJakartaSans(
        fontSize: 28.0,
        fontWeight: FontWeight.w800,
        color: Colors.white,
        letterSpacing: -0.5,
      );

  static TextStyle get displayMedium => GoogleFonts.plusJakartaSans(
        fontSize: 22.0,
        fontWeight: FontWeight.w700,
        color: Colors.white,
        letterSpacing: -0.3,
      );

  static TextStyle get headlineMedium => GoogleFonts.plusJakartaSans(
        fontSize: 20.0,
        fontWeight: FontWeight.w700,
        color: Colors.white,
      );

  static TextStyle get titleLarge => GoogleFonts.plusJakartaSans(
        fontSize: 18.0,
        fontWeight: FontWeight.w700,
        color: Colors.white,
      );

  static TextStyle get heading2 => titleLarge;

  static TextStyle get titleMedium => GoogleFonts.plusJakartaSans(
        fontSize: 15.0,
        fontWeight: FontWeight.w600,
        color: Colors.white,
      );

  static TextStyle get bodyLarge => GoogleFonts.plusJakartaSans(
        fontSize: 14.0,
        fontWeight: FontWeight.w500,
        color: Colors.white.withOpacity(0.9),
        height: 1.45,
      );

  static TextStyle get bodyMedium => GoogleFonts.plusJakartaSans(
        fontSize: 13.0,
        fontWeight: FontWeight.w400,
        color: Colors.white.withOpacity(0.85),
        height: 1.4,
      );

  static TextStyle get bodySmall => GoogleFonts.plusJakartaSans(
        fontSize: 12.0,
        fontWeight: FontWeight.w400,
        color: Colors.white.withOpacity(0.65),
      );

  static TextStyle get caption => GoogleFonts.plusJakartaSans(
        fontSize: 11.0,
        fontWeight: FontWeight.w500,
        color: Colors.white.withOpacity(0.6),
      );

  static TextStyle get button => GoogleFonts.plusJakartaSans(
        fontSize: 14.0,
        fontWeight: FontWeight.w600,
        color: Colors.white,
      );

  static TextStyle get eyebrow => GoogleFonts.plusJakartaSans(
        fontSize: 11.0,
        fontWeight: FontWeight.w700,
        letterSpacing: 1.0,
        color: AppColors.sky500,
      );

  // Microscopic Eyebrow Tags (High-End Pill Tag)
  static TextStyle get eyebrowTag => GoogleFonts.plusJakartaSans(
        fontSize: 10.0,
        fontWeight: FontWeight.w700,
        color: AppColors.sky300,
        letterSpacing: 1.4,
      );
}
