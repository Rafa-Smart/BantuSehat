import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/bino_mascot.dart';
import '../../../core/widgets/frosted_glass_card.dart';
import 'onboarding_slide_data.dart';

/// Kartu teks slide. Bino tampil di sisi kanan hanya bila lebar cukup,
/// sehingga layar sempit (320 px) tidak sesak.
class OnboardingSlideCard extends StatelessWidget {
  final OnboardingSlideData slide;
  final bool highContrast;

  const OnboardingSlideCard({
    super.key,
    required this.slide,
    required this.highContrast,
  });

  @override
  Widget build(BuildContext context) {
    return FrostedGlassCard(
      radius: 26,
      padding: const EdgeInsets.fromLTRB(22, 20, 18, 20),
      enableDoubleBezel: !highContrast,
      backgroundColor: highContrast
          ? Colors.white
          : Colors.white.withValues(alpha: 0.92),
      borderColor: highContrast ? AppColors.textMain : AppColors.sky200,
      child: LayoutBuilder(
        builder: (context, box) {
          final showBino = box.maxWidth >= 300;
          return Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Expanded(child: _Copy(slide: slide)),
              if (showBino) ...[
                const SizedBox(width: 8),
                BinoMascot(
                  pose: slide.pose,
                  height: 96,
                  semanticLabel: 'Karakter Bino: ${slide.title}',
                ),
              ],
            ],
          );
        },
      ),
    );
  }
}

class _Copy extends StatelessWidget {
  final OnboardingSlideData slide;
  const _Copy({required this.slide});

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
        decoration: BoxDecoration(
          color: AppColors.sky100,
          borderRadius: BorderRadius.circular(10),
        ),
        child: Text(
          slide.eyebrow,
          style: AppTypography.eyebrow.copyWith(
            color: AppColors.navy700,
            fontWeight: FontWeight.w800,
            fontSize: 10.5,
          ),
        ),
      ),
      const SizedBox(height: 12),
      Text(
        slide.title,
        style: AppTypography.displayLarge.copyWith(
          fontSize: 25,
          color: AppColors.navy800,
          fontWeight: FontWeight.w800,
          height: 1.15,
        ),
      ),
      const SizedBox(height: 8),
      Text(
        slide.description,
        style: AppTypography.bodyMedium.copyWith(
          color: AppColors.textMuted,
          height: 1.5,
        ),
      ),
    ],
  );
}
