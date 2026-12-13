import 'package:flutter/material.dart';

import '../../core/theme/app_typography.dart';
import 'screening_flow_shell.dart';

/// Compact classification result shown after a manual health log is saved.
class HealthLogResultBanner extends StatelessWidget {
  final IndicativeStatus status;
  final String label;
  final String summary;

  const HealthLogResultBanner({
    super.key,
    required this.status,
    required this.label,
    required this.summary,
  });

  @override
  Widget build(BuildContext context) {
    final color = statusColor(status);
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: statusBgColor(status),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: color.withValues(alpha: 0.5)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: AppTypography.titleMedium.copyWith(color: color)),
          const SizedBox(height: 6),
          Text(summary, style: AppTypography.bodySmall),
          const SizedBox(height: 6),
          Text(
            'Hasil indikatif, bukan diagnosis. Konfirmasikan ke tenaga kesehatan.',
            style: AppTypography.caption,
          ),
        ],
      ),
    );
  }
}
