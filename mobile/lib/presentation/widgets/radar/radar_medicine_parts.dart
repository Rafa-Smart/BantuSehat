import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/medicine_entity.dart';

/// Label sumber data obat (OpenFDA, RxNav, BPOM, katalog) berdasarkan tautan sumbernya.
({String label, Color color}) medicineSourceOf(MedicineEntity med) {
  final url = (med.sourceUrl ?? '').toLowerCase();
  if (url.contains('openfda') || url.contains('fda.gov')) {
    return (label: 'OpenFDA', color: AppColors.sky600);
  }
  if (url.contains('rxnav') || url.contains('nlm.nih.gov')) {
    return (label: 'RxNav NIH', color: AppColors.teal700);
  }
  if (med.bpomRegistrationNumber?.trim().isNotEmpty == true ||
      url.contains('bpom.go.id')) {
    return (label: 'BPOM RI', color: AppColors.kemenkesGreen);
  }
  return (label: 'Katalog Resmi', color: AppColors.navy700);
}

Color medicineClassColor(DrugClassification drugClass) => switch (drugClass) {
  DrugClassification.bebasTerbatas => AppColors.sky500,
  DrugClassification.keras => AppColors.rose500,
  _ => AppColors.triageGreen,
};

/// Lencana kecil berwarna (golongan obat atau sumber data).
class MedicineTag extends StatelessWidget {
  const MedicineTag(this.label, this.color, {super.key, this.filled = false});

  final String label;
  final Color color;
  final bool filled;

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final ink = highContrast ? AppColors.textMain : color;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: highContrast
            ? Colors.white
            : color.withValues(alpha: filled ? 0.14 : 0.08),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(
          color: highContrast
              ? AppColors.textMain
              : color.withValues(alpha: 0.4),
          width: highContrast ? 1.5 : 1,
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
        child: Text(
          label,
          style: TextStyle(
            color: ink,
            fontSize: 11.5,
            fontWeight: FontWeight.w800,
          ),
        ),
      ),
    );
  }
}

/// Satu baris keterangan (ikon + "label: nilai") di dalam kartu obat.
class MedicineFactRow extends StatelessWidget {
  const MedicineFactRow({super.key, required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(
          icon,
          size: 16,
          color: highContrast ? AppColors.textMain : AppColors.navy700,
        ),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            text,
            style: AppTypography.bodySmall.copyWith(
              color: highContrast ? AppColors.textMain : AppColors.textBody,
              fontSize: 13,
              height: 1.35,
            ),
          ),
        ),
      ],
    );
  }
}

/// Catatan keselamatan dengan garis aksen kuning di sisi kiri.
class MedicineSafetyNote extends StatelessWidget {
  const MedicineSafetyNote(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    return DecoratedBox(
      decoration: BoxDecoration(
        color: highContrast
            ? Colors.white
            : AppColors.amber500.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: highContrast
              ? AppColors.textMain
              : AppColors.amber500.withValues(alpha: 0.32),
          width: highContrast ? 1.5 : 1,
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.all(10),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(
              Icons.info_outline_rounded,
              size: 17,
              color: highContrast ? AppColors.textMain : AppColors.navy700,
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                text,
                style: AppTypography.caption.copyWith(
                  color: highContrast ? AppColors.textMain : AppColors.textBody,
                  height: 1.4,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
