import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/screening_explanation_entity.dart';
import '../patient_scan_summary_card.dart';

/// Penjelasan hasil wawancara untuk pasien awam: ringkasan lalu pertanyaan, jawaban, dan analisanya.
class ScreeningExplanationSection extends StatelessWidget {
  const ScreeningExplanationSection({
    super.key,
    required this.explanation,
    required this.loading,
  });

  final ScreeningExplanationEntity? explanation;
  final bool loading;

  @override
  Widget build(BuildContext context) {
    if (loading) {
      return Container(
        key: const Key('screening-explanation-loading'),
        width: double.infinity,
        margin: const EdgeInsets.only(bottom: 16),
        padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: const Color(0xFFE2E8F0)),
        ),
        child: const Text('Menyusun penjelasan hasil wawancara Anda...'),
      );
    }
    final data = explanation;
    if (data == null || data.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (data.summary != null)
          PatientScanSummaryCard(summary: data.summary!),
        if (data.review.isNotEmpty) ...[
          Text(
            'Pertanyaan, jawaban Anda, dan analisanya (${data.review.length})',
            style: AppTypography.titleMedium.copyWith(
              fontSize: 17,
              fontWeight: FontWeight.w800,
              color: AppColors.navy800,
            ),
          ),
          const SizedBox(height: 10),
          for (var i = 0; i < data.review.length; i++)
            _ReviewTile(index: i, item: data.review[i]),
          const SizedBox(height: 8),
        ],
      ],
    );
  }
}

class _ReviewTile extends StatelessWidget {
  const _ReviewTile({required this.index, required this.item});

  final int index;
  final ScreeningAnswerReviewEntity item;

  @override
  Widget build(BuildContext context) {
    final noteBackground = item.raisesRisk
        ? const Color(0xFFFFFBEB)
        : const Color(0xFFF8FAFC);
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CircleAvatar(
            radius: 13,
            backgroundColor: AppColors.navy800,
            child: Text(
              '${index + 1}',
              style: const TextStyle(
                color: Colors.white,
                fontSize: 12,
                fontWeight: FontWeight.w800,
              ),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  item.question,
                  style: AppTypography.bodyMedium.copyWith(
                    fontSize: 16,
                    fontWeight: FontWeight.w800,
                    color: AppColors.navy800,
                  ),
                ),
                const SizedBox(height: 6),
                Text.rich(
                  TextSpan(
                    children: [
                      const TextSpan(
                        text: 'Jawaban Anda: ',
                        style: TextStyle(fontWeight: FontWeight.w700),
                      ),
                      TextSpan(text: item.answer),
                    ],
                  ),
                  style: AppTypography.bodyMedium.copyWith(
                    fontSize: 15,
                    height: 1.45,
                    color: AppColors.textBody,
                  ),
                ),
                const SizedBox(height: 8),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: noteBackground,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text.rich(
                    TextSpan(
                      children: [
                        TextSpan(
                          text: item.raisesRisk
                              ? 'Ikut menaikkan risiko. '
                              : 'Tidak menambah risiko. ',
                          style: const TextStyle(fontWeight: FontWeight.w700),
                        ),
                        TextSpan(text: item.note),
                      ],
                    ),
                    style: AppTypography.bodyMedium.copyWith(
                      fontSize: 14,
                      height: 1.45,
                      color: AppColors.textBody,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
