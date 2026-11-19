import 'package:flutter/material.dart';

class AppColors {
  // Light clinical canvas. The brand navy is retained for high-contrast actions.
  static const Color canvasBg = Color(0xFFECF3F4);
  static const Color canvasGradStart = Color(0xFFF5F9F9);
  static const Color canvasGradEnd = Color(0xFFE7EFF1);

  static const LinearGradient canvasGradient = LinearGradient(
    begin: Alignment.topCenter,
    end: Alignment.bottomCenter,
    colors: [canvasGradStart, canvasGradStart, canvasGradEnd],
  );

  // Deep brand tones, reserved for high-contrast surfaces and overlays.
  static const Color navy950 = Color(0xFF0B2A32);
  static const Color navy900 = Color(0xFF103944);
  static const Color navy800 = Color(0xFF155365); // Primary brand navy / CTA
  static const Color navy700 = Color(0xFF236F7D); // Deep slate teal
  static const Color navy600 = Color(0xFF2D8490);
  static const Color navy500 = Color(0xFF4C9AA2);

  // Nordic Arctic Sky Blue (Accents & Highlights)
  static const Color sky100 = Color(0xFFEAF7F8);
  static const Color sky200 = Color(0xFFD3EEF0);
  static const Color sky300 = Color(0xFFB9E2E5); // Date pill & accent circle
  static const Color sky400 = Color(0xFF75C3C8);
  static const Color sky500 = Color(0xFF237783); // Accessible teal accent
  static const Color sky600 = Color(0xFF1F707A);

  // Typography Colors
  static const Color textMain = Color(0xFF17313B); // Deep clinical slate
  static const Color textBody = Color(0xFF34515B);
  static const Color textMuted = Color(0xFF576E76);
  static const Color textSubtle = Color(0xFF596F77);

  // Surfaces
  static const Color surfacePure = Color(0xFFFFFFFF);
  static const Color surfaceOff = Color(0xFFF4F8F8);
  static const Color surfaceSoft = Color(0xFFEAF1F2);

  // BPOM Drug Class Indicators
  static const Color bpomBebas = Color(0xFF22C55E); // Hijau
  static const Color bpomTerbatas = Color(0xFF0EA5E9); // Biru
  static const Color bpomKeras = Color(0xFFEF4444); // Merah K
  static const Color bpomOrange = Color(0xFFF59E0B); // Amber / Perhatian

  // Kemenkes & Health Standards
  static const Color kemenkesGreen = Color(0xFF147D53);

  // Triage Urgency Indicators
  static const Color triageGreen = Color(0xFF0F6B47);
  static const Color triageYellow = Color(0xFF8A5A00);
  static const Color triageRed = Color(0xFFB42335);

  // Modern Color Aliases
  static const Color rose500 = triageRed;
  static const Color amber500 = triageYellow;
  static const Color darkSurface = navy900;
}
