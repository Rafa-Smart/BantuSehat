import 'package:flutter/material.dart';

/// Ukuran dan warna dock kaca. Semua nilai visual dock ada di sini.
abstract final class DockStyle {
  static const Color glassFill = Color(0xD91B2433);
  static const Color glassFillHighContrast = Color(0xFF111827);
  static const Color glassBorder = Color(0x26FFFFFF);
  static const Color glassShadow = Color(0x66000000);
  static const Color activeFill = Color(0xFF2F7CF6);
  static const Color idleIcon = Color(0xB3FFFFFF);
  static const Color scrim = Color(0x59000000);

  static const double pillHeight = 66;
  static const double itemSize = 50;
  static const double actionSize = 60;
  static const double menuItemHeight = 56;
  static const double menuGap = 14;
  static const double menuSpacing = 10;
  static const double blurSigma = 24;

  static const Duration openDuration = Duration(milliseconds: 420);
  static const Duration closeDuration = Duration(milliseconds: 280);
  static const Duration selectionDuration = Duration(milliseconds: 320);
}
