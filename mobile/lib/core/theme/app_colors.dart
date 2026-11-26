import 'package:flutter/material.dart';

class AppColors {
  // Light clinical canvas. The brand navy is retained for high-contrast actions.
  static const Color canvasBg = Color(0xFFE8EFF4);
  static const Color canvasGradStart = Color(0xFFF3F7FA);
  static const Color canvasGradEnd = Color(0xFFDAE8F0);

  static const LinearGradient canvasGradient = LinearGradient(
    begin: Alignment.topCenter,
    end: Alignment.bottomCenter,
    colors: [canvasGradStart, canvasGradStart, canvasGradEnd],
  );

  // Deep brand tones, reserved for high-contrast surfaces and overlays.
  static const Color navy950 = Color(0xFF061D2B);
  static const Color navy900 = Color(0xFF082838);
  static const Color navy800 = Color(0xFF07394C);
  static const Color navy700 = Color(0xFF104D64);
  static const Color navy600 = Color(0xFF226B86);
  static const Color navy500 = Color(0xFF4E91AC);

  // Nordic Arctic Sky Blue (Accents & Highlights)
  static const Color sky100 = Color(0xFFEAF5FA);
  static const Color sky200 = Color(0xFFD8EBF4);
  static const Color sky300 = Color(0xFFBDE4F1);
  static const Color sky400 = Color(0xFF9CCDE1);
  static const Color sky500 = Color(0xFF66AECB);
  static const Color sky600 = Color(0xFF377E99);

  // Typography Colors
  static const Color textMain = Color(0xFF0B2D3D);
  static const Color textBody = Color(0xFF294957);
  static const Color textMuted = Color(0xFF4D6977);
  static const Color textSubtle = Color(0xFF526E7B);

  // Surfaces
  static const Color surfacePure = Color(0xFFFFFFFF);
  static const Color surfaceOff = Color(0xFFF7FAFB);
  static const Color surfaceSoft = Color(0xFFEAF2F7);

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

  // Modern Color Aliases & Accents
  static const Color rose500 = triageRed;
  static const Color rose600 = Color(0xFFE11D48);
  static const Color amber500 = triageYellow;
  static const Color amber600 = Color(0xFFD97706);
  static const Color emerald600 = Color(0xFF059669);
  static const Color darkSurface = navy900;

  // Teal Clinical Handshake Accents
  static const Color teal50 = Color(0xFFF0FDFA);
  static const Color teal200 = Color(0xFF99F6E4);
  static const Color teal700 = Color(0xFF0F766E);
  static const Color teal800 = Color(0xFF115E59);
}
