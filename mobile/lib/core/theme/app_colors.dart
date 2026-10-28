import 'package:flutter/material.dart';

class AppColors {
  // Studio Canvas Backdrop
  static const Color canvasBg = Color(0xFFE3ECF1);
  static const Color canvasGradStart = Color(0xFF03121A);
  static const Color canvasGradEnd = Color(0xFF082838);

  static const LinearGradient canvasGradient = LinearGradient(
    begin: Alignment.topCenter,
    end: Alignment.bottomCenter,
    colors: [navy950, navy900, Color(0xFF062230)],
  );

  // Primary Petroleum Navy
  static const Color navy950 = Color(0xFF03121A); // Ultra dark deep midnight
  static const Color navy900 = Color(0xFF051C27); // Deep Petroleum
  static const Color navy800 = Color(0xFF082838); // Primary Brand Navy (CTA, Active Bento)
  static const Color navy700 = Color(0xFF0C364C); // Deep slate navy
  static const Color navy600 = Color(0xFF10435E);
  static const Color navy500 = Color(0xFF1A5676);

  // Nordic Arctic Sky Blue (Accents & Highlights)
  static const Color sky100 = Color(0xFFEEF6FA);
  static const Color sky200 = Color(0xFFD6EAF3);
  static const Color sky300 = Color(0xFFBFE0EC); // Date Pill & Accent Circle
  static const Color sky400 = Color(0xFF8EBCD3);
  static const Color sky500 = Color(0xFF5EA8CF); // Active Slider / Ticks
  static const Color sky600 = Color(0xFF3F8BB1);

  // Typography Colors
  static const Color textMain = Color(0xFF082838); // Deep petroleum
  static const Color textBody = Color(0xFF1D3E50);
  static const Color textMuted = Color(0xFF6E8796); // Slate blue
  static const Color textSubtle = Color(0xFF9AB1BF);

  // Surfaces
  static const Color surfacePure = Color(0xFFFFFFFF);
  static const Color surfaceOff = Color(0xFFF8FAFC);
  static const Color surfaceSoft = Color(0xFFF0F4F7);

  // BPOM Drug Class Indicators
  static const Color bpomBebas = Color(0xFF22C55E); // Hijau
  static const Color bpomTerbatas = Color(0xFF0EA5E9); // Biru
  static const Color bpomKeras = Color(0xFFEF4444); // Merah K
  static const Color bpomOrange = Color(0xFFF59E0B); // Amber / Perhatian

  // Kemenkes & Health Standards
  static const Color kemenkesGreen = Color(0xFF10B981);

  // Triage Urgency Indicators
  static const Color triageGreen = Color(0xFF10B981);
  static const Color triageYellow = Color(0xFFF59E0B);
  static const Color triageRed = Color(0xFFEF4444);

  // Modern Color Aliases
  static const Color rose500 = triageRed;
  static const Color amber500 = triageYellow;
  static const Color darkSurface = navy900;
}

