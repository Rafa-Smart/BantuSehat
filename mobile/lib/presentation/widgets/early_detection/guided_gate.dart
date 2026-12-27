import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/frosted_glass_card.dart';
import '../../../domain/services/early_detection/guided_steps.dart';
import '../../../domain/services/early_detection/test_guides.dart';
import 'test_guide_card.dart';

ButtonStyle get _primary => FilledButton.styleFrom(
  minimumSize: const Size.fromHeight(54),
  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
);

/// Layar pembuka: untuk apa tes, persiapan, langkah lengkap, lalu satu tombol mulai.
class GuidedIntro extends StatelessWidget {
  const GuidedIntro({
    super.key,
    required this.test,
    required this.guideId,
    required this.onStart,
    this.startLabel = 'Mulai tes',
    this.extra = const [],
  });

  final GuidedTestId test;
  final TestGuideId guideId;
  final VoidCallback onStart;
  final String startLabel;
  final List<Widget> extra;

  @override
  Widget build(BuildContext context) {
    final brief = guidedBriefs[test]!;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        TestGuideCard(id: guideId, initiallyExpanded: true),
        const SizedBox(height: 14),
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: const Color(0xFFFFF4DD),
            borderRadius: BorderRadius.circular(16),
          ),
          child: Text.rich(
            TextSpan(
              children: [
                const TextSpan(
                  text: 'Posisi: ',
                  style: TextStyle(fontWeight: FontWeight.w800),
                ),
                TextSpan(text: brief.position),
              ],
            ),
            style: AppTypography.bodyMedium.copyWith(height: 1.5),
          ),
        ),
        ...extra,
        const SizedBox(height: 12),
        Text(
          brief.kind == GuidedKind.eye
              ? 'Sistem akan memandu mata kanan lebih dulu, lalu mata kiri. Anda tinggal mengikuti petunjuk.'
              : 'Sistem akan memandu tangan kanan lebih dulu, lalu tangan kiri. Anda tinggal mengikuti petunjuk.',
          style: AppTypography.bodySmall.copyWith(color: AppColors.textMuted),
        ),
        const SizedBox(height: 14),
        FilledButton(
          style: _primary,
          onPressed: onStart,
          child: Text(startLabel),
        ),
      ],
    );
  }
}

/// Layar jeda sebelum tiap sisi: cara menutup mata/menyiapkan tangan, apa yang dilakukan, dan mengapa.
class GuidedGate extends StatelessWidget {
  const GuidedGate({
    super.key,
    required this.test,
    required this.side,
    required this.onReady,
    this.extra = const [],
  });

  final GuidedTestId test;
  final GuidedSide side;
  final VoidCallback onReady;
  final List<Widget> extra;

  @override
  Widget build(BuildContext context) {
    final brief = guidedBriefs[test]!;
    final copy = gateCopy(brief.kind, side);
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            copy.counter,
            style: AppTypography.caption.copyWith(
              color: AppColors.sky600,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            copy.heading,
            style: AppTypography.titleLarge.copyWith(
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AppColors.sky100,
              borderRadius: BorderRadius.circular(16),
            ),
            child: Text(
              copy.instruction,
              style: AppTypography.bodyMedium.copyWith(
                fontWeight: FontWeight.w700,
                height: 1.45,
              ),
            ),
          ),
          const SizedBox(height: 14),
          Text(
            'Yang akan Anda lakukan',
            style: AppTypography.titleMedium.copyWith(
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 8),
          for (var i = 0; i < brief.actions.length; i++)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  CircleAvatar(
                    radius: 11,
                    backgroundColor: AppColors.navy800,
                    child: Text(
                      '${i + 1}',
                      style: const TextStyle(fontSize: 11, color: Colors.white),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      brief.actions[i],
                      style: AppTypography.bodyMedium.copyWith(height: 1.4),
                    ),
                  ),
                ],
              ),
            ),
          const SizedBox(height: 4),
          Text.rich(
            TextSpan(
              children: [
                const TextSpan(
                  text: 'Mengapa: ',
                  style: TextStyle(fontWeight: FontWeight.w800),
                ),
                TextSpan(text: brief.why),
              ],
            ),
            style: AppTypography.bodySmall.copyWith(
              color: AppColors.textMuted,
              height: 1.45,
            ),
          ),
          ...extra,
          const SizedBox(height: 16),
          FilledButton(
            style: _primary,
            onPressed: onReady,
            child: Text(copy.button),
          ),
        ],
      ),
    );
  }
}
