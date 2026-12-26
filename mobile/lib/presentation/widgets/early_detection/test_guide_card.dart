import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/frosted_glass_card.dart';
import '../../../domain/services/early_detection/test_guides.dart';

/// Kartu panduan awam: untuk apa tes ini, persiapan, langkah bernomor, dan arti tombol.
/// [compact] = ringkas (bisa dibuka) saat tes sedang berjalan.
class TestGuideCard extends StatelessWidget {
  const TestGuideCard({
    super.key,
    required this.id,
    this.compact = false,
    this.initiallyExpanded = false,
  });

  final TestGuideId id;
  final bool compact;
  final bool initiallyExpanded;

  @override
  Widget build(BuildContext context) {
    final guide = testGuide(id);
    final body = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text.rich(
          TextSpan(
            children: [
              const TextSpan(
                text: 'Untuk apa: ',
                style: TextStyle(fontWeight: FontWeight.w800),
              ),
              TextSpan(text: guide.purpose),
            ],
          ),
          style: AppTypography.bodyMedium,
        ),
        _list('Yang perlu disiapkan', guide.prepare, numbered: false),
        _list('Langkah-langkahnya', guide.steps, numbered: true),
        if (guide.controls.isNotEmpty)
          _list('Arti tombol dan istilah', guide.controls, numbered: false),
      ],
    );

    if (compact) {
      return Container(
        decoration: BoxDecoration(
          color: AppColors.sky100,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppColors.sky200),
        ),
        child: Theme(
          data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
          child: ExpansionTile(
            initiallyExpanded: initiallyExpanded,
            tilePadding: const EdgeInsets.symmetric(horizontal: 14),
            childrenPadding: const EdgeInsets.fromLTRB(14, 0, 14, 14),
            expandedCrossAxisAlignment: CrossAxisAlignment.start,
            title: Text(
              'Bingung caranya? Lihat panduan ${guide.title}',
              style: AppTypography.bodyMedium.copyWith(
                fontWeight: FontWeight.w700,
              ),
            ),
            children: [body],
          ),
        ),
      );
    }

    return FrostedGlassCard(
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'PANDUAN TES · ${guide.duration}',
            style: const TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w800,
              letterSpacing: 0.4,
              color: AppColors.sky600,
            ),
          ),
          const SizedBox(height: 4),
          Text(guide.title, style: AppTypography.titleLarge),
          const SizedBox(height: 4),
          Text(
            guide.summary,
            style: AppTypography.bodyMedium.copyWith(
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 12),
          body,
        ],
      ),
    );
  }

  Widget _list(String title, List<String> items, {required bool numbered}) =>
      Padding(
        padding: const EdgeInsets.only(top: 14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              title.toUpperCase(),
              style: const TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w800,
                letterSpacing: 0.4,
                color: AppColors.sky600,
              ),
            ),
            const SizedBox(height: 6),
            for (var i = 0; i < items.length; i++)
              Padding(
                padding: const EdgeInsets.only(bottom: 4),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    SizedBox(
                      width: 22,
                      child: Text(
                        numbered ? '${i + 1}.' : '•',
                        style: AppTypography.bodySmall,
                      ),
                    ),
                    Expanded(
                      child: Text(items[i], style: AppTypography.bodySmall),
                    ),
                  ],
                ),
              ),
          ],
        ),
      );
}
