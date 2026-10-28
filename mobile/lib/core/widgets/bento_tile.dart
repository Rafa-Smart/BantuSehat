import 'package:flutter/material.dart';
import '../theme/app_colors.dart';
import '../theme/app_typography.dart';
import 'frosted_glass_card.dart';

class BentoTile extends StatelessWidget {
  final String title;
  final String subtitle;
  final String tag;
  final IconData icon;
  final VoidCallback onTap;
  final Color? accentColor;
  final bool isFeatured;

  const BentoTile({
    super.key,
    required this.title,
    required this.subtitle,
    required this.tag,
    required this.icon,
    required this.onTap,
    this.accentColor,
    this.isFeatured = false,
  });

  @override
  Widget build(BuildContext context) {
    final effectiveAccent = accentColor ?? AppColors.sky500;

    return FrostedGlassCard(
      onTap: onTap,
      fillColor: isFeatured ? AppColors.navy800 : null,
      padding: const EdgeInsets.all(16.0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: isFeatured
                      ? Colors.white.withOpacity(0.12)
                      : effectiveAccent.withOpacity(0.15),
                ),
                child: Icon(
                  icon,
                  size: 20,
                  color: isFeatured ? Colors.white : effectiveAccent,
                ),
              ),
              Container(
                decoration: BoxDecoration(
                  color: isFeatured
                      ? Colors.white.withOpacity(0.14)
                      : effectiveAccent.withOpacity(0.12),
                  borderRadius: BorderRadius.circular(999.0),
                ),
                padding: const EdgeInsets.symmetric(horizontal: 8.0, vertical: 3.0),
                child: Text(
                  tag,
                  style: AppTypography.eyebrowTag.copyWith(
                    color: isFeatured ? Colors.white : effectiveAccent,
                    fontSize: 8.5,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: AppTypography.titleMedium.copyWith(
                  color: isFeatured ? Colors.white : AppColors.textMain,
                  fontWeight: FontWeight.w700,
                  fontSize: 16.0,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                subtitle,
                style: AppTypography.bodySmall.copyWith(
                  color: isFeatured ? Colors.white.withOpacity(0.75) : AppColors.textMuted,
                  fontSize: 11.5,
                  height: 1.3,
                ),
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: [
              Container(
                width: 24,
                height: 24,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: isFeatured
                      ? Colors.white.withOpacity(0.14)
                      : AppColors.navy800.withOpacity(0.08),
                ),
                child: Icon(
                  Icons.arrow_forward_rounded,
                  size: 13,
                  color: isFeatured ? Colors.white : AppColors.navy800,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
