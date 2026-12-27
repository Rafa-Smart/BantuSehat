import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/soap_entity.dart';

/// Ringkasan jelas semua pemeriksaan di catatan: yang paling penting di atas, bahasa sehari-hari.
class SoapOverviewCards extends StatelessWidget {
  const SoapOverviewCards({super.key, required this.items});

  final List<SoapOverviewItemEntity> items;

  (Color, Color, String) _style(String level) => switch (level) {
    'segera' => (
      const Color(0xFFFFF1F2),
      const Color(0xFFE11D48),
      'Segera ditangani',
    ),
    'perhatian' => (
      const Color(0xFFFFFBEB),
      const Color(0xFFD97706),
      'Perlu perhatian',
    ),
    'normal' => (const Color(0xFFECFDF5), const Color(0xFF059669), 'Normal'),
    _ => (const Color(0xFFF0F9FF), const Color(0xFF0284C7), 'Informasi'),
  };

  @override
  Widget build(BuildContext context) {
    if (items.isEmpty) return const SizedBox.shrink();
    return Column(
      key: const Key('soap-overview-cards'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Ringkasan pemeriksaan',
          style: AppTypography.titleMedium.copyWith(
            fontSize: 16,
            fontWeight: FontWeight.w800,
            color: AppColors.navy800,
          ),
        ),
        const SizedBox(height: 8),
        for (final item in items) _tile(item),
        const SizedBox(height: 4),
      ],
    );
  }

  Widget _tile(SoapOverviewItemEntity item) {
    final (background, accent, label) = _style(item.level);
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: accent.withValues(alpha: 0.5)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: 8,
            runSpacing: 4,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 3,
                ),
                decoration: BoxDecoration(
                  color: accent,
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  label,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 12,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
              Text(
                item.title,
                style: AppTypography.bodyMedium.copyWith(
                  fontWeight: FontWeight.w800,
                  color: AppColors.navy800,
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            item.text,
            style: AppTypography.bodyMedium.copyWith(
              fontSize: 15,
              height: 1.5,
              color: AppColors.textBody,
            ),
          ),
        ],
      ),
    );
  }
}
