import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';

/// Baris dokumen lab yang terbaca tetapi belum dinilai otomatis; ditampilkan apa adanya.
class LabUnreadRowsCard extends StatelessWidget {
  const LabUnreadRowsCard({super.key, required this.rows});

  final List<String> rows;

  @override
  Widget build(BuildContext context) {
    if (rows.isEmpty) return const SizedBox.shrink();
    return Container(
      key: const Key('lab-unread-rows'),
      width: double.infinity,
      margin: const EdgeInsets.only(top: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Baris lain di dokumen Anda (${rows.length})',
            style: AppTypography.bodyMedium.copyWith(
              fontWeight: FontWeight.w800,
              color: AppColors.navy800,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            'Teks ini terbaca dari dokumen tetapi belum bisa dinilai otomatis. Tanyakan artinya kepada dokter.',
            style: AppTypography.bodySmall,
          ),
          const SizedBox(height: 8),
          for (final row in rows)
            Container(
              width: double.infinity,
              margin: const EdgeInsets.only(bottom: 6),
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              decoration: BoxDecoration(
                color: const Color(0xFFF8FAFC),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Text(row, style: AppTypography.bodySmall),
            ),
        ],
      ),
    );
  }
}
