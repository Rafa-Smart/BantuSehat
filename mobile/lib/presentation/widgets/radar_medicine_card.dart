import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../domain/entities/medicine_entity.dart';
import 'radar/radar_medicine_parts.dart';

/// Kartu satu produk obat: nama + golongan, merek, keterangan registrasi,
/// catatan keselamatan, lalu dua tombol aksi sejajar.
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

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final classColor = medicineClassColor(med.drugClass);
    final source = medicineSourceOf(med);
    final safetyNote = med.warnings?.trim().isNotEmpty == true
        ? med.warnings!.trim()
        : 'Katalog ini hanya memuat status registrasi produk. Informasi dosis dan kesesuaian pasien tidak tersedia.';
    final facts = <(IconData, String)>[
      if (med.bpomRegistrationNumber?.trim().isNotEmpty == true)
        (
          Icons.confirmation_number_outlined,
          'Nomor registrasi BPOM: ${med.bpomRegistrationNumber!.trim()}',
        ),
      if (med.verifiedAt?.trim().isNotEmpty == true)
        (
          Icons.verified_outlined,
          'Diverifikasi: ${_formatDate(med.verifiedAt!.trim())}',
        ),
      if (med.registrationExpiresAt?.trim().isNotEmpty == true)
        (
          Icons.event_available_outlined,
          'Izin edar tercatat berlaku sampai: ${_formatDate(med.registrationExpiresAt!.trim())}',
        ),
    ];

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      decoration: BoxDecoration(
        color: AppColors.surfacePure,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: highContrast ? AppColors.textMain : AppColors.surfaceLine,
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                DecoratedBox(
                  decoration: BoxDecoration(
                    color: classColor.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: SizedBox.square(
                    dimension: 42,
                    child: Icon(
                      Icons.medication_rounded,
                      color: highContrast ? AppColors.textMain : classColor,
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        med.genericName,
                        style: AppTypography.titleMedium.copyWith(
                          fontSize: 16,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        'Merk: ${med.brandNamesFormatted}',
                        style: AppTypography.bodySmall.copyWith(
                          color: highContrast
                              ? AppColors.textMain
                              : AppColors.textMuted,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: [
                MedicineTag(
                  med.drugClass.displayName,
                  classColor,
                  filled: true,
                ),
                MedicineTag(source.label, source.color),
              ],
            ),
            if (facts.isNotEmpty) ...[
              const SizedBox(height: 10),
              for (var i = 0; i < facts.length; i++) ...[
                if (i > 0) const SizedBox(height: 6),
                MedicineFactRow(icon: facts[i].$1, text: facts[i].$2),
              ],
            ],
            const SizedBox(height: 12),
            MedicineSafetyNote(safetyNote),
            const SizedBox(height: 12),
            _actions(highContrast),
          ],
        ),
      ),
    );
  }

  Widget _actions(bool highContrast) {
    final verifyUrl = med.bpomVerificationUri;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: OutlinedButton.icon(
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(0, 46),
                  padding: const EdgeInsets.symmetric(horizontal: 8),
                ),
                icon: const Icon(Icons.alarm_add_rounded, size: 17),
                label: const Text(
                  'Jadwal minum',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
                ),
                onPressed: onReminder,
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: verifyUrl == null
                  ? _NoLink(highContrast: highContrast)
                  : ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.navy800,
                        foregroundColor: Colors.white,
                        minimumSize: const Size(0, 46),
                        padding: const EdgeInsets.symmetric(horizontal: 8),
                      ),
                      icon: const Icon(Icons.verified_outlined, size: 17),
                      label: const Text(
                        'Cek izin edar',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      onPressed: () => onVerify(verifyUrl),
                    ),
            ),
          ],
        ),
        if (med.catalogRef != null && onDetail != null)
          TextButton.icon(
            style: TextButton.styleFrom(minimumSize: const Size(0, 44)),
            icon: const Icon(Icons.open_in_new_rounded, size: 16),
            label: const Text('Lihat detail produk'),
            onPressed: onDetail,
          ),
      ],
    );
  }

  String _formatDate(String value) {
    final date = DateTime.tryParse(value)?.toLocal();
    if (date == null) return value;
    return '${date.day.toString().padLeft(2, '0')}/'
        '${date.month.toString().padLeft(2, '0')}/${date.year}';
  }
}

class _NoLink extends StatelessWidget {
  const _NoLink({required this.highContrast});

  final bool highContrast;

  @override
  Widget build(BuildContext context) {
    final color = highContrast ? AppColors.textMain : AppColors.textMuted;
    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: highContrast ? AppColors.textMain : AppColors.sky200,
        ),
      ),
      child: SizedBox(
        height: 46,
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.link_off_rounded, size: 16, color: color),
            const SizedBox(width: 6),
            Flexible(
              child: Text(
                'Tanpa tautan BPOM',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: AppTypography.caption.copyWith(
                  color: color,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
