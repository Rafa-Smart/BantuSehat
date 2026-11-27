import 'package:flutter/material.dart';

import '../../core/theme/app_typography.dart';
import '../../core/theme/app_colors.dart';
import '../../core/widgets/bino_mascot.dart';

/// Shared header dimensions and copy from clone_healty's secondary screens.
class CloneSectionHeader extends StatelessWidget {
  final String eyebrow;
  final String title;
  final String description;
  final String glyph;
  final Widget? trailing;

  const CloneSectionHeader({
    super.key,
    required this.eyebrow,
    required this.title,
    required this.description,
    required this.glyph,
    this.trailing,
  });

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        eyebrow,
        style: AppTypography.eyebrow.copyWith(
          fontSize: 12,
          letterSpacing: 1.5,
          color: AppColors.sky600,
        ),
      ),
      const SizedBox(height: 5),
      Row(
        children: [
          Expanded(
            child: Semantics(
              header: true,
              child: Text(
                title,
                softWrap: true,
                style: AppTypography.displayMedium.copyWith(
                  fontSize: 27,
                  fontWeight: FontWeight.w600,
                  letterSpacing: -0.85,
                  height: 1.2,
                  color: AppColors.navy900,
                ),
              ),
            ),
          ),
          trailing ??
              Container(
                width: 50,
                height: 54,
                alignment: Alignment.bottomCenter,
                decoration: BoxDecoration(
                  color: MediaQuery.highContrastOf(context)
                      ? Colors.white
                      : AppColors.sky100.withValues(alpha: 0.78),
                  borderRadius: BorderRadius.circular(17),
                  border: Border.all(
                    color: MediaQuery.highContrastOf(context)
                        ? AppColors.textMain
                        : Colors.white,
                  ),
                ),
                child: BinoMascot(
                  pose: title.toLowerCase().contains('chat')
                      ? BinoPose.chat
                      : title.toLowerCase().contains('radar')
                      ? BinoPose.search
                      : title.toLowerCase().contains('pindai')
                      ? BinoPose.lab
                      : BinoPose.happy,
                  width: 46,
                  height: 50,
                ),
              ),
        ],
      ),
      const SizedBox(height: 5),
      Text(
        description,
        style: AppTypography.bodySmall.copyWith(
          fontSize: 14,
          height: 1.5,
          color: AppColors.textMuted,
        ),
      ),
    ],
  );
}
