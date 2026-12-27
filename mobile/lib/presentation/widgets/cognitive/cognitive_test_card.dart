import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/frosted_glass_card.dart';

/// Kartu satu tes deteksi dini: judul, petunjuk singkat, lalu isi tes.
class CognitiveTestCard extends StatelessWidget {
  const CognitiveTestCard({
    super.key,
    required this.title,
    required this.children,
    this.hint,
  });

  final String title;
  final String? hint;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            title,
            style: AppTypography.titleMedium.copyWith(
              fontWeight: FontWeight.w800,
            ),
          ),
          if (hint != null) ...[
            const SizedBox(height: 6),
            Text(
              hint!,
              style: AppTypography.bodySmall.copyWith(
                color: AppColors.textMuted,
                height: 1.4,
              ),
            ),
          ],
          const SizedBox(height: 16),
          ...children,
        ],
      ),
    );
  }
}

/// Warna hasil jawaban: hijau benar, merah salah, netral bila tidak dinilai.
({Color border, Color fill, Color text}) answerTone(bool? ok) => switch (ok) {
  true => (
    border: AppColors.triageGreen,
    fill: const Color(0xFFECFDF5),
    text: const Color(0xFF065F46),
  ),
  false => (
    border: AppColors.rose500,
    fill: const Color(0xFFFFF1F2),
    text: const Color(0xFF9F1239),
  ),
  null => (
    border: AppColors.sky200,
    fill: AppColors.sky100,
    text: AppColors.navy800,
  ),
};
