import 'package:flutter/material.dart';

import '../../core/theme/app_typography.dart';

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
          fontSize: 9,
          letterSpacing: 1.5,
          color: const Color(0xFF7193A4),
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
                maxLines: 2,
                style: AppTypography.displayMedium.copyWith(
                  fontSize: 27,
                  fontWeight: FontWeight.w600,
                  letterSpacing: -0.85,
                  height: 1.2,
                  color: const Color(0xFF092E40),
                ),
              ),
            ),
          ),
          trailing ??
              Text(
                glyph,
                style: AppTypography.displayMedium.copyWith(
                  fontSize: 24,
                  color: const Color(0xFF75B3CC),
                ),
              ),
        ],
      ),
      const SizedBox(height: 5),
      Text(
        description,
        style: AppTypography.bodySmall.copyWith(
          fontSize: 11.5,
          height: 1.5,
          color: const Color(0xFF6E8B99),
        ),
      ),
    ],
  );
}
