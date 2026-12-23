import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/medicine_entity.dart';

class RadarMedicineCard extends StatelessWidget {
  const RadarMedicineCard({
    super.key,
    required this.med,
    required this.onReminder,
    required this.onVerify,
    this.onDetail,
  });

  final MedicineEntity med;
  final VoidCallback onReminder;
  final ValueChanged<Uri> onVerify;
  final VoidCallback? onDetail;

  Widget _buildMedicineSourceChip(MedicineEntity med, bool highContrast) {
    final url = (med.sourceUrl ?? '').toLowerCase();
    final String label;
    final Color color;
    if (url.contains('openfda') || url.contains('fda.gov')) {
      label = 'OpenFDA';
      color = AppColors.sky600;
    } else if (url.contains('rxnav') || url.contains('nlm.nih.gov')) {
      label = 'RxNav NIH';
      color = AppColors.teal700;
    } else if (med.bpomRegistrationNumber?.trim().isNotEmpty == true ||
        url.contains('bpom.go.id')) {
      label = 'BPOM RI';
      color = AppColors.kemenkesGreen;
    } else {
      label = 'Katalog Resmi';
      color = AppColors.navy700;
    }
    return Container(
      margin: const EdgeInsets.only(left: 8),
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        color: highContrast ? Colors.white : color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(
          color: highContrast
              ? AppColors.textMain
              : color.withValues(alpha: 0.45),
        ),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: highContrast ? AppColors.textMain : color,
          fontSize: 11,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final textScale = MediaQuery.textScalerOf(context).scale(14) / 14;
    final safetyNote = med.warnings?.trim().isNotEmpty == true
        ? med.warnings!.trim()
        : 'Katalog ini hanya memuat status registrasi produk. Informasi dosis dan kesesuaian pasien tidak tersedia.';
    final verificationUrl = med.bpomVerificationUri;
    Color classColor = AppColors.triageGreen;
    if (med.drugClass == DrugClassification.bebasTerbatas) {
      classColor = AppColors.sky500;
    }
    if (med.drugClass == DrugClassification.keras) {
      classColor = AppColors.rose500;
    }
    final badgeColor = highContrast ? AppColors.textMain : classColor;
    final metadata = <({IconData icon, String label, String value})>[
      if (med.bpomRegistrationNumber?.trim().isNotEmpty == true)
        (
          icon: Icons.confirmation_number_outlined,
          label: 'Nomor registrasi BPOM',
          value: med.bpomRegistrationNumber!.trim(),
        ),
      if (med.verifiedAt?.trim().isNotEmpty == true)
        (
          icon: Icons.verified_outlined,
          label: 'Diverifikasi',
          value: _formatMedicineDate(med.verifiedAt!.trim()),
        ),
      if (med.registrationExpiresAt?.trim().isNotEmpty == true)
        (
          icon: Icons.event_available_outlined,
          label: 'Izin edar tercatat berlaku sampai',
          value: _formatMedicineDate(med.registrationExpiresAt!.trim()),
        ),
    ];

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      child: FrostedGlassCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            LayoutBuilder(
              builder: (context, constraints) {
                final badge = Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 3,
                  ),
                  decoration: BoxDecoration(
                    color: highContrast
                        ? Colors.white
                        : classColor.withValues(alpha: 0.08),
                    borderRadius: BorderRadius.circular(6),
                    border: Border.all(
                      color: badgeColor,
                      width: highContrast ? 1.5 : 1,
                    ),
                  ),
                  child: Text(
                    med.drugClass.displayName,
                    style: TextStyle(
                      color: badgeColor,
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                );
                final name = Text(
                  med.genericName,
                  style: AppTypography.titleMedium.copyWith(fontSize: 16),
                );
                if (constraints.maxWidth < 340 || textScale > 1.15) {
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [name, const SizedBox(height: 7), badge],
                  );
                }
                return Row(
                  children: [
                    Expanded(child: name),
                    const SizedBox(width: 8),
                    Flexible(child: badge),
                  ],
                );
              },
            ),
            const SizedBox(height: 4),
            Row(
              children: [
                Expanded(
                  child: Text(
                    'Merk: ${med.brandNamesFormatted}',
                    style: AppTypography.bodySmall.copyWith(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.textMuted,
                      fontSize: 13,
                    ),
                  ),
                ),
                _buildMedicineSourceChip(med, highContrast),
              ],
            ),
            if (metadata.isNotEmpty) ...[
              const SizedBox(height: 10),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: highContrast ? Colors.white : AppColors.surfaceOff,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(
                    color: highContrast ? AppColors.textMain : AppColors.sky200,
                    width: highContrast ? 1.5 : 1,
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    for (var index = 0; index < metadata.length; index++) ...[
                      if (index > 0) const SizedBox(height: 8),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Icon(
                            metadata[index].icon,
                            size: 17,
                            color: highContrast
                                ? AppColors.textMain
                                : AppColors.navy700,
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              '${metadata[index].label}: ${metadata[index].value}',
                              style: AppTypography.bodySmall.copyWith(
                                color: highContrast
                                    ? AppColors.textMain
                                    : AppColors.textBody,
                                fontSize: 13,
                                height: 1.35,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ],
                ),
              ),
            ],
            if (med.catalogRef != null && onDetail != null)
              Align(
                alignment: Alignment.centerLeft,
                child: TextButton.icon(
                  style: TextButton.styleFrom(minimumSize: const Size(0, 48)),
                  icon: const Icon(Icons.open_in_new_rounded, size: 16),
                  label: const Text('Lihat detail produk'),
                  onPressed: onDetail,
                ),
              ),
            const SizedBox(height: 10),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(12),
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
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(
                    Icons.info_outline_rounded,
                    size: 18,
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.navy700,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      safetyNote,
                      style: AppTypography.bodySmall.copyWith(
                        color: highContrast
                            ? AppColors.textMain
                            : AppColors.textBody,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            Wrap(
              alignment: WrapAlignment.end,
              spacing: 8,
              runSpacing: 8,
              children: [
                OutlinedButton.icon(
                  icon: const Icon(Icons.alarm_add_rounded, size: 16),
                  label: const Text(
                    'Atur Jadwal Minum',
                    style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                  ),
                  onPressed: onReminder,
                ),
                Align(
                  alignment: Alignment.centerRight,
                  child: verificationUrl == null
                      ? Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 8,
                          ),
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(
                              color: highContrast
                                  ? AppColors.textMain
                                  : AppColors.sky200,
                              width: highContrast ? 1.5 : 1,
                            ),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                Icons.link_off_rounded,
                                size: 16,
                                color: highContrast
                                    ? AppColors.textMain
                                    : AppColors.textMuted,
                              ),
                              const SizedBox(width: 6),
                              Text(
                                'Tanpa tautan BPOM',
                                style: AppTypography.caption.copyWith(
                                  color: highContrast
                                      ? AppColors.textMain
                                      : AppColors.textMuted,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ],
                          ),
                        )
                      : ElevatedButton.icon(
                          style: ElevatedButton.styleFrom(
                            backgroundColor: AppColors.navy800,
                            foregroundColor: Colors.white,
                            minimumSize: const Size(0, 48),
                            padding: const EdgeInsets.symmetric(
                              horizontal: 14,
                              vertical: 8,
                            ),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(10),
                            ),
                          ),
                          icon: Icon(Icons.verified_outlined, size: 16),
                          label: const Text(
                            'Cek izin edar BPOM',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          onPressed: () => onVerify(verificationUrl),
                        ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  String _formatMedicineDate(String value) {
    final date = DateTime.tryParse(value)?.toLocal();
    if (date == null) return value;
    return '${date.day.toString().padLeft(2, '0')}/'
        '${date.month.toString().padLeft(2, '0')}/${date.year}';
  }
}
