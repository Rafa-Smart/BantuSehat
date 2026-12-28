import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/medicine_entity.dart';

/// Kartu ringkas informasi umum obat (katalog awal): nama, golongan, fungsi, jadwal minum.
class RadarGeneralMedicineTile extends StatelessWidget {
  const RadarGeneralMedicineTile({
    super.key,
    required this.med,
    required this.onReminder,
  });

  final MedicineEntity med;
  final VoidCallback onReminder;

  Color get _classColor => switch (med.drugClass) {
    DrugClassification.bebas => AppColors.triageGreen,
    DrugClassification.bebasTerbatas => AppColors.sky500,
    DrugClassification.keras => AppColors.rose500,
  };

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final color = highContrast ? AppColors.textMain : _classColor;
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      child: FrostedGlassCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Wrap(
              spacing: 8,
              runSpacing: 6,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                Text(
                  med.genericName,
                  style: AppTypography.titleMedium.copyWith(fontSize: 16),
                ),
                _chip(med.drugClass.displayName, color, highContrast),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              med.indication,
              style: AppTypography.bodySmall.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textBody,
                height: 1.4,
              ),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: Text(
                    med.isPrescriptionRequired
                        ? '℞ Wajib resep dokter'
                        : '✓ Tanpa resep',
                    style: TextStyle(
                      color: med.isPrescriptionRequired
                          ? AppColors.rose500
                          : AppColors.triageGreen,
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                OutlinedButton.icon(
                  icon: const Icon(Icons.alarm_add_rounded, size: 16),
                  label: const Text(
                    'Atur Jadwal Minum',
                    style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                  ),
                  onPressed: onReminder,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _chip(String label, Color color, bool highContrast) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
    decoration: BoxDecoration(
      color: highContrast ? Colors.white : color.withValues(alpha: 0.08),
      borderRadius: BorderRadius.circular(6),
      border: Border.all(color: color, width: highContrast ? 1.5 : 1),
    ),
    child: Text(
      label,
      style: TextStyle(color: color, fontSize: 12, fontWeight: FontWeight.w700),
    ),
  );
}
