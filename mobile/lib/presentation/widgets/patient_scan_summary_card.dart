import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../domain/entities/patient_scan_summary_entity.dart';

/// Hasil scan dalam bahasa awam: kesimpulan, arti, langkah, dan tanda bahaya tanpa istilah teknis.
class PatientScanSummaryCard extends StatelessWidget {
  const PatientScanSummaryCard({super.key, required this.summary});

  final PatientScanSummaryEntity summary;

  (Color, Color, String) get _style => switch (summary.level) {
    'segera' => (
      const Color(0xFFFFF1F2),
      const Color(0xFFE11D48),
      'Segera diperiksa',
    ),
    'perhatian' => (
      const Color(0xFFFFFBEB),
      const Color(0xFFD97706),
      'Perlu perhatian',
    ),
    _ => (const Color(0xFFECFDF5), const Color(0xFF059669), 'Cenderung aman'),
  };

  @override
  Widget build(BuildContext context) {
    final (background, accent, label) = _style;
    return Container(
      key: const Key('patient-scan-summary'),
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: accent, width: 2),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
            decoration: BoxDecoration(
              color: accent,
              borderRadius: BorderRadius.circular(999),
            ),
            child: Text(
              label,
              style: const TextStyle(
                color: Colors.white,
                fontSize: 13,
                fontWeight: FontWeight.w800,
              ),
            ),
          ),
          const SizedBox(height: 12),
          Text(
            summary.headline,
            style: AppTypography.titleMedium.copyWith(
              fontSize: 19,
              fontWeight: FontWeight.w800,
              color: AppColors.navy800,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            summary.summary,
            style: AppTypography.bodyMedium.copyWith(
              fontSize: 16,
              height: 1.5,
              color: AppColors.textBody,
            ),
          ),
          for (final point in summary.points) ...[
            const SizedBox(height: 10),
            _PointTile(point: point),
          ],
          _BulletBlock(
            title: 'Yang sebaiknya Anda lakukan',
            items: summary.actions,
            color: AppColors.navy800,
          ),
          _BulletBlock(
            title: 'Segera ke dokter bila muncul',
            items: summary.warningSigns,
            color: const Color(0xFFE11D48),
          ),
          const SizedBox(height: 12),
          Text(
            '${summary.fromAi ? 'Dijelaskan oleh AI dari hasil pemeriksaan Anda. ' : ''}'
            'Ini bukan diagnosis; dokter yang memastikan.',
            style: AppTypography.caption.copyWith(color: AppColors.textMuted),
          ),
        ],
      ),
    );
  }
}

class _PointTile extends StatelessWidget {
  const _PointTile({required this.point});

  final PatientScanPointEntity point;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.85),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (point.title.isNotEmpty)
            Text(
              point.title,
              style: AppTypography.bodyMedium.copyWith(
                fontWeight: FontWeight.w800,
                color: AppColors.navy800,
              ),
            ),
          Text(
            point.text,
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

class _BulletBlock extends StatelessWidget {
  const _BulletBlock({
    required this.title,
    required this.items,
    required this.color,
  });

  final String title;
  final List<String> items;
  final Color color;

  @override
  Widget build(BuildContext context) {
    if (items.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: 14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: AppTypography.bodyMedium.copyWith(
              fontWeight: FontWeight.w800,
              color: AppColors.navy800,
            ),
          ),
          for (final item in items)
            Padding(
              padding: const EdgeInsets.only(top: 6),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Padding(
                    padding: const EdgeInsets.only(top: 8, right: 10),
                    child: Container(
                      width: 6,
                      height: 6,
                      decoration: BoxDecoration(
                        color: color,
                        shape: BoxShape.circle,
                      ),
                    ),
                  ),
                  Expanded(
                    child: Text(
                      item,
                      style: AppTypography.bodyMedium.copyWith(
                        fontSize: 15,
                        height: 1.5,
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
