import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../theme/app_colors.dart';
import '../theme/app_typography.dart';

class ButtonInButton extends StatelessWidget {
  final String label;
  final VoidCallback? onTap;
  final VoidCallback? onPressed;
  final IconData? icon;
  final IconData trailingIcon;
  final Color backgroundColor;
  final Color textColor;
  final bool isLoading;

  const ButtonInButton({
    super.key,
    required this.label,
    this.onTap,
    this.onPressed,
    this.icon,
    this.trailingIcon = Icons.arrow_forward_rounded,
    this.backgroundColor = AppColors.navy800,
    this.textColor = Colors.white,
    this.isLoading = false,
  });

  @override
  Widget build(BuildContext context) {
    final callback = onTap ?? onPressed;
    final isUnavailable = callback == null && !isLoading;
    final highContrast = MediaQuery.highContrastOf(context);
    final labelColor = isUnavailable
        ? highContrast
              ? AppColors.textMain
              : AppColors.textMuted
        : textColor;
    final iconColor = isUnavailable ? labelColor : textColor;
    return FilledButton(
      onPressed: isLoading || callback == null
          ? null
          : () {
              HapticFeedback.lightImpact();
              callback();
            },
      style: FilledButton.styleFrom(
        animationDuration: MediaQuery.disableAnimationsOf(context)
            ? Duration.zero
            : const Duration(milliseconds: 180),
        backgroundColor: backgroundColor,
        foregroundColor: textColor,
        disabledBackgroundColor: isLoading
            ? backgroundColor
            : highContrast
            ? Colors.white
            : AppColors.surfaceSoft,
        disabledForegroundColor: isLoading
            ? textColor
            : highContrast
            ? AppColors.textMain
            : AppColors.textMuted,
        minimumSize: const Size(0, 54),
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(999),
          side: highContrast
              ? BorderSide(
                  color: isUnavailable ? AppColors.textMain : Colors.white,
                  width: 1.5,
                )
              : BorderSide.none,
        ),
        textStyle: AppTypography.titleMedium,
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Expanded(
            child: Text(
              label,
              style: AppTypography.titleMedium.copyWith(color: labelColor),
            ),
          ),
          const SizedBox(width: 12),
          if (isLoading)
            Semantics(
              liveRegion: true,
              label: 'Sedang memproses',
              child: ExcludeSemantics(
                child: SizedBox(
                  width: 20,
                  height: 20,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: textColor,
                  ),
                ),
              ),
            )
          else
            DecoratedBox(
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: isUnavailable
                    ? highContrast
                          ? AppColors.surfaceSoft
                          : AppColors.textMuted.withValues(alpha: 0.12)
                    : Colors.white.withValues(
                        alpha: highContrast ? 0.08 : 0.14,
                      ),
                border: highContrast
                    ? Border.all(
                        color: isUnavailable
                            ? AppColors.textMain
                            : Colors.white,
                      )
                    : null,
              ),
              child: SizedBox.square(
                dimension: 30,
                child: Icon(
                  icon ?? trailingIcon,
                  size: 17,
                  color: iconColor,
                ),
              ),
            ),
        ],
      ),
    );
  }
}
