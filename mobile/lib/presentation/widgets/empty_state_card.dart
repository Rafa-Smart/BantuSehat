import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';

class EmptyStateCard extends StatelessWidget {
  final IconData icon;
  final String message;
  final String? title;
  final String? actionLabel;
  final IconData actionIcon;
  final bool isActionPrimary;
  final VoidCallback? onAction;

  const EmptyStateCard({
    super.key,
    required this.icon,
    required this.message,
    this.title,
    this.actionLabel,
    this.actionIcon = Icons.arrow_forward_rounded,
    this.isActionPrimary = false,
    this.onAction,
  });

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    return FrostedGlassCard(
      radius: 22,
      enableDoubleBezel: !highContrast,
      backgroundColor: highContrast
          ? Colors.white
          : Colors.white.withValues(alpha: 0.88),
      borderColor: highContrast ? AppColors.textMain : AppColors.sky200,
      borderWidth: highContrast ? 1.5 : 1,
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 54,
            height: 54,
            decoration: BoxDecoration(
              color: highContrast ? Colors.white : AppColors.sky100,
              shape: BoxShape.circle,
              border: highContrast
                  ? Border.all(color: AppColors.textMain, width: 1.5)
                  : null,
            ),
            child: Icon(
              icon,
              size: 26,
              color: highContrast ? AppColors.textMain : AppColors.navy800,
            ),
          ),
          const SizedBox(height: 14),
          if (title != null) ...[
            Semantics(
              header: true,
              child: Text(
                title!,
                textAlign: TextAlign.center,
                style: AppTypography.titleMedium.copyWith(
                  color: AppColors.textMain,
                ),
              ),
            ),
            const SizedBox(height: 6),
          ],
          Text(
            message,
            textAlign: TextAlign.center,
            style:
                (title == null
                        ? AppTypography.bodyMedium
                        : AppTypography.bodySmall)
                    .copyWith(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.textBody,
                      height: 1.45,
                    ),
          ),
          if (actionLabel != null && onAction != null) ...[
            const SizedBox(height: 16),
            SizedBox(
              width: double.infinity,
              child: isActionPrimary
                  ? FilledButton.icon(
                      onPressed: onAction,
                      icon: Icon(actionIcon),
                      label: Text(actionLabel!),
                      style: FilledButton.styleFrom(
                        minimumSize: const Size.fromHeight(48),
                        side: highContrast
                            ? const BorderSide(color: Colors.white, width: 1.5)
                            : null,
                      ),
                    )
                  : OutlinedButton.icon(
                      onPressed: onAction,
                      icon: Icon(actionIcon),
                      label: Text(actionLabel!),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: AppColors.navy800,
                        minimumSize: const Size.fromHeight(48),
                        side: BorderSide(
                          color: highContrast
                              ? AppColors.textMain
                              : AppColors.navy800,
                          width: highContrast ? 1.5 : 1,
                        ),
                      ),
                    ),
            ),
          ],
        ],
      ),
    );
  }
}
