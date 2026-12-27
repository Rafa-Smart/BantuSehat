import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';

/// Rincian teknis (untuk dokter) yang tertutup bawaan agar hasil utama tetap mudah dibaca.
class ScanTechnicalDetails extends StatelessWidget {
  const ScanTechnicalDetails({super.key, required this.children});

  final List<Widget> children;

  /// Bila ringkasan awam tersedia, rincian dilipat; bila tidak, tampil seperti sebelumnya.
  static List<Widget> wrap(bool collapse, List<Widget> children) =>
      collapse ? [ScanTechnicalDetails(children: children)] : children;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.sky200),
      ),
      child: Theme(
        data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
        child: ExpansionTile(
          key: const Key('scan-technical-details'),
          tilePadding: const EdgeInsets.symmetric(horizontal: 16),
          childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
          title: const Text(
            'Rincian teknis pemeriksaan (untuk dokter)',
            style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
          ),
          children: children,
        ),
      ),
    );
  }
}
