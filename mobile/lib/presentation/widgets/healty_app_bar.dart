import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import 'sos_badge_button.dart';
import 'sos_countdown_sheet.dart';

/// Header seragam untuk semua halaman selain beranda:
/// tombol kembali, judul halaman, dan SOS merah di kanan.
class HealtyAppBar extends StatelessWidget implements PreferredSizeWidget {
  const HealtyAppBar({
    super.key,
    this.title,
    this.actions = const [],
    this.bottom,
    this.leading,
    this.onBack,
    this.showSos = true,
    this.centerTitle = false,
    this.backgroundColor,
    this.foregroundColor,
    this.elevation,
  });

  final Widget? title;
  final List<Widget> actions;
  final PreferredSizeWidget? bottom;
  final Widget? leading;

  /// Dipanggil saat tombol kembali ditekan. Bila null, memakai `Navigator.maybePop`.
  final VoidCallback? onBack;
  final bool showSos;
  final bool centerTitle;
  final Color? backgroundColor;
  final Color? foregroundColor;
  final double? elevation;

  @override
  Size get preferredSize =>
      Size.fromHeight(kToolbarHeight + (bottom?.preferredSize.height ?? 0));

  @override
  Widget build(BuildContext context) {
    final canGoBack = onBack != null || Navigator.canPop(context);
    return AppBar(
      title: title,
      centerTitle: centerTitle,
      titleSpacing: 4,
      backgroundColor: backgroundColor ?? Colors.transparent,
      surfaceTintColor: Colors.transparent,
      elevation: elevation ?? 0,
      scrolledUnderElevation: 0,
      foregroundColor: foregroundColor ?? AppColors.navy800,
      titleTextStyle: AppTypography.titleMedium.copyWith(
        color: AppColors.navy800,
        fontWeight: FontWeight.w700,
      ),
      bottom: bottom,
      leading:
          leading ??
          (canGoBack
              ? IconButton(
                  tooltip: 'Kembali',
                  icon: const Icon(Icons.arrow_back_rounded),
                  onPressed: onBack ?? () => Navigator.maybePop(context),
                )
              : null),
      actions: [
        ...actions,
        if (showSos)
          Padding(
            padding: const EdgeInsets.only(right: 12),
            child: SosBadgeButton(
              onPressed: () =>
                  showSosCountdownSheet(context, triggerSource: 'manual_sos'),
            ),
          ),
      ],
    );
  }
}
