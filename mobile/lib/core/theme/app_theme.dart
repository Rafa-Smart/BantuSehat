import 'package:flutter/material.dart';

import 'app_colors.dart';
import 'app_typography.dart';

abstract final class AppTheme {
  static final light = ThemeData(
    useMaterial3: true,
    brightness: Brightness.light,
    scaffoldBackgroundColor: AppColors.canvasBg,
    primaryColor: AppColors.navy800,
    colorScheme: const ColorScheme.light(
      primary: AppColors.navy800,
      onPrimary: Colors.white,
      secondary: AppColors.sky500,
      onSecondary: AppColors.navy950,
      surface: AppColors.surfacePure,
      onSurface: AppColors.textMain,
      error: AppColors.triageRed,
    ),
    fontFamily: 'Outfit',
    textTheme: AppTypography.textTheme,
    dividerTheme: const DividerThemeData(
      color: AppColors.surfaceLine,
      thickness: 1,
      space: 1,
    ),
    listTileTheme: const ListTileThemeData(
      iconColor: AppColors.textMuted,
      textColor: AppColors.textMain,
      contentPadding: EdgeInsets.symmetric(horizontal: 16),
    ),
    cardTheme: const CardThemeData(
      elevation: 0,
      margin: EdgeInsets.zero,
      color: AppColors.surfacePure,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.all(Radius.circular(14)),
        side: BorderSide(color: AppColors.surfaceLine),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: AppColors.surfaceOff,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: AppColors.surfaceLine),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: AppColors.surfaceLine),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: AppColors.navy800, width: 1.5),
      ),
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: AppColors.canvasBg,
      surfaceTintColor: Colors.transparent,
      scrolledUnderElevation: 0,
      titleSpacing: 20,
      iconTheme: IconThemeData(color: AppColors.textMain),
      foregroundColor: AppColors.textMain,
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: AppColors.surfacePure,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      insetPadding: const EdgeInsets.symmetric(horizontal: 24, vertical: 24),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(18),
        side: const BorderSide(color: AppColors.surfaceLine),
      ),
      titleTextStyle: AppTypography.titleLarge,
      contentTextStyle: AppTypography.bodyLarge,
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: AppColors.surfacePure,
      surfaceTintColor: Colors.transparent,
      constraints: BoxConstraints(maxWidth: 640),
      // Custom modal surfaces provide their own handle or close action.
      showDragHandle: false,
      dragHandleColor: AppColors.sky300,
      dragHandleSize: Size(36, 4),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: AppColors.navy800,
        foregroundColor: Colors.white,
        disabledBackgroundColor: AppColors.surfaceSoft,
        disabledForegroundColor: AppColors.textMuted,
        minimumSize: const Size(48, 48),
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 13),
        textStyle: AppTypography.button,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: AppColors.navy800,
        disabledForegroundColor: AppColors.textMuted,
        minimumSize: const Size(48, 48),
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 13),
        textStyle: AppTypography.button.copyWith(color: AppColors.navy800),
        side: const BorderSide(color: AppColors.surfaceLine),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: AppColors.navy800,
        disabledForegroundColor: AppColors.textMuted,
        minimumSize: const Size(48, 48),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        textStyle: AppTypography.button.copyWith(color: AppColors.navy800),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: AppColors.navy800,
        foregroundColor: Colors.white,
        disabledBackgroundColor: AppColors.surfaceSoft,
        disabledForegroundColor: AppColors.textMuted,
        minimumSize: const Size(48, 48),
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 13),
        textStyle: AppTypography.button,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    ),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: AppColors.textMain,
      contentTextStyle: AppTypography.bodyMedium.copyWith(color: Colors.white),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
    ),
  );
  static final highContrast = _buildHighContrast(light);

  static ThemeData _buildHighContrast(ThemeData appTheme) {
    final highContrastInputTheme = appTheme.inputDecorationTheme.copyWith(
      fillColor: Colors.white,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: AppColors.textMain, width: 1.5),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: AppColors.textMain, width: 1.5),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: AppColors.navy800, width: 2),
      ),
      disabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: AppColors.textMuted, width: 1.5),
      ),
    );

    return appTheme.copyWith(
      inputDecorationTheme: highContrastInputTheme,
      bottomSheetTheme: appTheme.bottomSheetTheme.copyWith(
        backgroundColor: Colors.white,
        dragHandleColor: AppColors.textMain,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
          side: BorderSide(color: AppColors.textMain, width: 1.5),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: appTheme.filledButtonTheme.style?.copyWith(
          backgroundColor: WidgetStateProperty.resolveWith(
            (states) => states.contains(WidgetState.disabled)
                ? Colors.white
                : AppColors.navy800,
          ),
          foregroundColor: WidgetStateProperty.resolveWith(
            (states) => states.contains(WidgetState.disabled)
                ? AppColors.textMuted
                : Colors.white,
          ),
          side: WidgetStateProperty.resolveWith(
            (states) => states.contains(WidgetState.disabled)
                ? const BorderSide(color: AppColors.textMuted, width: 1.5)
                : const BorderSide(color: Colors.white, width: 1.5),
          ),
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: appTheme.elevatedButtonTheme.style?.copyWith(
          backgroundColor: WidgetStateProperty.resolveWith(
            (states) => states.contains(WidgetState.disabled)
                ? Colors.white
                : AppColors.navy800,
          ),
          foregroundColor: WidgetStateProperty.resolveWith(
            (states) => states.contains(WidgetState.disabled)
                ? AppColors.textMuted
                : Colors.white,
          ),
          side: WidgetStateProperty.resolveWith<BorderSide?>(
            (states) => states.contains(WidgetState.disabled)
                ? const BorderSide(color: AppColors.textMuted, width: 1.5)
                : const BorderSide(color: Colors.white, width: 1.5),
          ),
        ),
      ),
      checkboxTheme: appTheme.checkboxTheme.copyWith(
        side: const BorderSide(color: AppColors.textMuted, width: 1.5),
      ),
      sliderTheme: appTheme.sliderTheme.copyWith(
        activeTrackColor: AppColors.textMain,
        inactiveTrackColor: AppColors.textMuted,
        thumbColor: AppColors.textMain,
        overlayColor: AppColors.textMuted.withValues(alpha: 0.18),
        valueIndicatorColor: AppColors.textMain,
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: appTheme.outlinedButtonTheme.style?.copyWith(
          foregroundColor: WidgetStateProperty.resolveWith(
            (states) => states.contains(WidgetState.disabled)
                ? AppColors.textMuted
                : AppColors.navy800,
          ),
          side: WidgetStateProperty.resolveWith(
            (states) => BorderSide(
              color: states.contains(WidgetState.disabled)
                  ? AppColors.textMuted
                  : AppColors.textMain,
              width: 1.5,
            ),
          ),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: appTheme.textButtonTheme.style?.copyWith(
          foregroundColor: WidgetStateProperty.resolveWith(
            (states) => states.contains(WidgetState.disabled)
                ? AppColors.textMuted
                : AppColors.navy800,
          ),
        ),
      ),
      chipTheme: appTheme.chipTheme.copyWith(
        backgroundColor: Colors.white,
        selectedColor: Colors.white,
        secondarySelectedColor: Colors.white,
        checkmarkColor: AppColors.textMain,
        side: const BorderSide(color: AppColors.textMuted, width: 1.5),
        labelStyle: AppTypography.bodySmall.copyWith(color: AppColors.textMain),
        secondaryLabelStyle: AppTypography.bodySmall.copyWith(
          color: AppColors.textMain,
        ),
        iconTheme: const IconThemeData(color: AppColors.textMain),
      ),
      dialogTheme: appTheme.dialogTheme.copyWith(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: const BorderSide(color: AppColors.textMain, width: 1.5),
        ),
      ),
    );
  }
}
