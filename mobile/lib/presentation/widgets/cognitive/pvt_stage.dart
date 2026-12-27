import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';

enum PvtState { wait, go, early }

/// Kotak tes reaksi: biru tua saat menunggu, hijau saat harus ditekan.
class PvtStage extends StatelessWidget {
  const PvtStage({
    super.key,
    required this.state,
    required this.label,
    this.onTap,
  });

  final PvtState state;
  final String label;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final color = switch (state) {
      PvtState.go => AppColors.triageGreen,
      PvtState.early => AppColors.rose600,
      PvtState.wait => AppColors.navy800,
    };
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 150),
        height: 240,
        padding: const EdgeInsets.symmetric(horizontal: 24),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: color,
          borderRadius: BorderRadius.circular(24),
        ),
        child: Text(
          label,
          textAlign: TextAlign.center,
          style: AppTypography.titleLarge.copyWith(
            color: Colors.white,
            fontWeight: FontWeight.w800,
          ),
        ),
      ),
    );
  }
}
