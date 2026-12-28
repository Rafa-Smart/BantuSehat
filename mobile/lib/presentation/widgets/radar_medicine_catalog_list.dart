import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../domain/entities/medicine_entity.dart';
import 'radar_general_medicine_tile.dart';
import 'radar_medicine_card.dart';

const _generalInfoNotice =
    'Daftar ini informasi umum nama dan fungsi obat, bukan produk terverifikasi BPOM '
    'dan bukan pengganti resep dokter. Cari nama obat untuk melihat produk dengan '
    'nomor izin edar resmi.';

/// Daftar obat: katalog awal dikelompokkan per huruf; hasil pencarian satu daftar.
class RadarMedicineCatalogList extends StatelessWidget {
  const RadarMedicineCatalogList({
    super.key,
    required this.medicines,
    required this.query,
    required this.onReminder,
    required this.onVerify,
    required this.onDetail,
  });

  final List<MedicineEntity> medicines;
  final String query;
  final ValueChanged<MedicineEntity> onReminder;
  final ValueChanged<Uri> onVerify;
  final ValueChanged<MedicineEntity> onDetail;

  bool get _isCatalog => query.trim().isEmpty;

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final muted = highContrast ? AppColors.textMain : AppColors.textMuted;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          _isCatalog
              ? '${medicines.length} obat umum, urut abjad'
              : 'Ditemukan ${medicines.length} produk dengan sumber dan tanggal verifikasi',
          style: AppTypography.caption.copyWith(
            color: muted,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 10),
        if (_isCatalog) ...[
          _notice(highContrast),
          for (final entry in _groupByInitial()) ..._group(entry),
        ] else
          for (final medicine in medicines) _card(medicine),
      ],
    );
  }

  Widget _notice(bool highContrast) => Container(
    width: double.infinity,
    margin: const EdgeInsets.only(bottom: 14),
    padding: const EdgeInsets.all(12),
    decoration: BoxDecoration(
      color: highContrast ? Colors.white : AppColors.sky100,
      borderRadius: BorderRadius.circular(12),
      border: Border.all(
        color: highContrast ? AppColors.textMain : AppColors.sky200,
      ),
    ),
    child: Text(
      _generalInfoNotice,
      style: AppTypography.bodySmall.copyWith(
        color: highContrast ? AppColors.textMain : AppColors.navy700,
        height: 1.45,
      ),
    ),
  );

  List<MapEntry<String, List<MedicineEntity>>> _groupByInitial() {
    final groups = <String, List<MedicineEntity>>{};
    for (final medicine in medicines) {
      final name = medicine.genericName.trim();
      final initial = name.isEmpty ? '#' : name[0].toUpperCase();
      groups.putIfAbsent(initial, () => []).add(medicine);
    }
    return groups.entries.toList()..sort((a, b) => a.key.compareTo(b.key));
  }

  List<Widget> _group(MapEntry<String, List<MedicineEntity>> entry) => [
    Padding(
      padding: const EdgeInsets.only(bottom: 8, top: 4),
      child: Container(
        width: 34,
        height: 34,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: AppColors.navy700,
          borderRadius: BorderRadius.circular(11),
        ),
        child: Semantics(
          header: true,
          label: 'Obat berawalan ${entry.key}',
          child: ExcludeSemantics(
            child: Text(
              entry.key,
              style: const TextStyle(
                color: Colors.white,
                fontSize: 15,
                fontWeight: FontWeight.w800,
              ),
            ),
          ),
        ),
      ),
    ),
    for (final medicine in entry.value) _card(medicine),
  ];

  Widget _card(MedicineEntity medicine) => medicine.isGeneralInfo
      ? RadarGeneralMedicineTile(
          med: medicine,
          onReminder: () => onReminder(medicine),
        )
      : RadarMedicineCard(
          med: medicine,
          onReminder: () => onReminder(medicine),
          onVerify: onVerify,
          onDetail: medicine.catalogRef == null
              ? null
              : () => onDetail(medicine),
        );
}
