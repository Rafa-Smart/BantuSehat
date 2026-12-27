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
        _panel(
          AppColors.sky100,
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
            style: AppTypography.bodyMedium.copyWith(height: 1.5),
          ),
        ),
        _panel(
          const Color(0xFFE9F7EF),
          _section('Yang perlu disiapkan', [
            for (final item in guide.prepare) _checkRow(item),
          ]),
        ),
        _section('Langkah-langkahnya', [
          for (var i = 0; i < guide.steps.length; i++)
            _stepRow(i + 1, guide.steps[i]),
        ], top: 16),
        if (guide.controls.isNotEmpty)
          _panel(
            const Color(0xFFFFF4DD),
            _section('Arti tombol dan istilah', [
              for (final item in guide.controls) _noteRow(item),
            ]),
            top: 16,
          ),
      ],
    );

    if (compact) {
      return Material(
        color: AppColors.surfacePure,
        clipBehavior: Clip.antiAlias,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
          side: const BorderSide(color: AppColors.sky200),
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
                fontWeight: FontWeight.w800,
                fontSize: 15,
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
          Text(
            guide.title,
            style: AppTypography.titleLarge.copyWith(fontSize: 22),
          ),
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

  Widget _panel(Color color, Widget child, {double top = 0}) => Padding(
    padding: EdgeInsets.only(top: top),
    child: Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: color,
        borderRadius: BorderRadius.circular(16),
      ),
      child: child,
    ),
  );

  Widget _section(String title, List<Widget> rows, {double top = 0}) => Padding(
    padding: EdgeInsets.only(top: top),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title.toUpperCase(),
          style: const TextStyle(
            fontSize: 12.5,
            fontWeight: FontWeight.w800,
            letterSpacing: 0.3,
            color: AppColors.navy900,
          ),
        ),
        const SizedBox(height: 10),
        ...rows,
      ],
    ),
  );

  Widget _checkRow(String text) => Padding(
    padding: const EdgeInsets.only(bottom: 8),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Icon(
          Icons.check_circle_rounded,
          size: 20,
          color: AppColors.emerald600,
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Text(
            text,
            style: AppTypography.bodyMedium.copyWith(height: 1.45),
          ),
        ),
      ],
    ),
  );

  Widget _stepRow(int number, String text) => Container(
    margin: const EdgeInsets.only(bottom: 8),
    padding: const EdgeInsets.all(12),
    decoration: BoxDecoration(
      color: AppColors.surfacePure,
      borderRadius: BorderRadius.circular(14),
      border: Border.all(color: AppColors.sky200),
    ),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        CircleAvatar(
          radius: 15,
          backgroundColor: AppColors.navy900,
          child: Text(
            '$number.',
            style: const TextStyle(
              color: Colors.white,
              fontWeight: FontWeight.w800,
              fontSize: 13,
            ),
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Padding(
            padding: const EdgeInsets.only(top: 4),
            child: Text(
              text,
              style: AppTypography.bodyMedium.copyWith(height: 1.45),
            ),
          ),
        ),
      ],
    ),
  );

  Widget _noteRow(String text) => Container(
    margin: const EdgeInsets.only(bottom: 8),
    padding: const EdgeInsets.only(left: 10),
    decoration: const BoxDecoration(
      border: Border(left: BorderSide(color: Color(0xFFF2B84B), width: 4)),
    ),
    child: Text(text, style: AppTypography.bodyMedium.copyWith(height: 1.45)),
  );
}
