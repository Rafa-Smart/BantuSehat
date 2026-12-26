import 'package:flutter/material.dart';

import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/frosted_glass_card.dart';
import '../../../domain/entities/health_measurement_entity.dart';

/// Riwayat tes nada (setara hearing-history-card.tsx).
class HearingHistoryCard extends StatelessWidget {
  final List<HealthMeasurementEntity> items;
  final Future<void> Function(String id) onDelete;

  const HearingHistoryCard({
    super.key,
    required this.items,
    required this.onDelete,
  });

  int _count(Object? value) => value is List ? value.length : 0;

  @override
  Widget build(BuildContext context) {
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Riwayat Tes Nada', style: AppTypography.titleMedium),
          const SizedBox(height: 8),
          if (items.isEmpty)
            Text('Belum ada riwayat tes nada.', style: AppTypography.caption)
          else
            for (final item in items.take(5))
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(
                  'Kanan ${_count(item.result['right_heard_hz'])}/7 nada · Kiri ${_count(item.result['left_heard_hz'])}/7 nada',
                  style: AppTypography.bodyMedium,
                ),
                subtitle: Text(
                  item.measuredAt.toLocal().toString().substring(0, 16),
                  style: AppTypography.caption,
                ),
                trailing: IconButton(
                  tooltip: 'Hapus riwayat',
                  icon: const Icon(Icons.delete_outline_rounded),
                  onPressed: () => onDelete(item.id),
                ),
              ),
        ],
      ),
    );
  }
}
