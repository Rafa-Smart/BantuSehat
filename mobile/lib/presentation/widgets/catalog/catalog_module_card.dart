import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';

class CatalogModuleCard extends StatelessWidget {
  const CatalogModuleCard({
    super.key,
    required this.icon,
    required this.accent,
    required this.title,
    required this.description,
    this.details = const [],
    this.action,
    this.onTap,
  });

  final IconData icon;
  final Color accent;
  final String title;
  final String description;
  final List<String> details;
  final Widget? action;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final iconColor = highContrast ? AppColors.textMain : accent;
    final shape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(18),
      side: BorderSide(
        color: highContrast ? AppColors.textMain : AppColors.surfaceLine,
      ),
    );

    return Material(
      color: AppColors.surfacePure,
      shape: shape,
      clipBehavior: Clip.antiAlias,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: InkWell(
              customBorder: shape,
              onTap: onTap,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(14, 12, 10, 12),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    DecoratedBox(
                      decoration: BoxDecoration(
                        color: iconColor.withValues(alpha: 0.09),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: SizedBox.square(
                        dimension: 46,
                        child: Icon(icon, size: 24, color: iconColor),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            title,
                            style: AppTypography.titleMedium.copyWith(
                              fontSize: 16,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            description,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: AppTypography.bodySmall.copyWith(
                              height: 1.35,
                            ),
                          ),
                          if (details.isNotEmpty) ...[
                            const SizedBox(height: 6),
                            Wrap(
                              spacing: 8,
                              runSpacing: 4,
                              children: [
                                for (final detail in details)
                                  Text(
                                    detail,
                                    style: AppTypography.caption.copyWith(
                                      fontSize: 12,
                                    ),
                                  ),
                              ],
                            ),
                          ],
                        ],
                      ),
                    ),
                    if (action == null || onTap == null) ...[
                      const SizedBox(width: 6),
                      Icon(
                        onTap == null
                            ? Icons.lock_outline_rounded
                            : Icons.chevron_right_rounded,
                        size: 24,
                        color: AppColors.textMuted,
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ),
          ?action,
        ],
      ),
    );
  }
}
