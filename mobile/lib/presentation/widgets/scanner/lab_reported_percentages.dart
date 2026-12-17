import 'package:flutter/material.dart';

import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/frosted_glass_card.dart';
import '../../../domain/entities/lab_entity.dart';

class LabReportedPercentages extends StatelessWidget {
  final List<LabReportedPercentage> items;

  const LabReportedPercentages({super.key, required this.items});

  @override
  Widget build(BuildContext context) {
    final locale = Localizations.localeOf(context);
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Persentase jenis sel darah putih',
            style: AppTypography.bodyMedium.copyWith(
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            'Angka ini menunjukkan porsi tiap jenis sel dari seluruh sel darah '
            'putih. Status tiap persentase belum dinilai karena rentang '
            'rujukannya tidak terbaca.',
            style: AppTypography.bodySmall,
          ),
          const SizedBox(height: 10),
          for (final item in items)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 4),
              child: Row(
                children: [
                  Expanded(
                    child: Text(item.testName, style: AppTypography.bodySmall),
                  ),
                  const SizedBox(width: 12),
                  Text(
                    _formatPercentage(item.value, locale),
                    style: AppTypography.bodySmall.copyWith(
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }

  String _formatPercentage(double value, Locale locale) {
    final formatted = value
        .toStringAsFixed(2)
        .replaceFirst(RegExp(r'\.?0+$'), '');
    return '${locale.languageCode == 'id' ? formatted.replaceFirst('.', ',') : formatted}%';
  }
}
