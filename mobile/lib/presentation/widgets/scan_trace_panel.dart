import 'package:flutter/material.dart';

import '../../domain/entities/scan_trace_entity.dart';

const _stepLabels = {
  'validasi_input': 'Validasi input',
  'gerbang_kualitas': 'Kualitas foto dan penghapusan metadata',
  'konteks_profil': 'Konteks profil',
  'klasifikasi_visual': 'Klasifikasi visual',
  'gerbang_cakupan': 'Gerbang cakupan lesi',
  'aturan_risiko': 'Aturan risiko ABCDE',
  'aturan_triase': 'Aturan triase',
  'pertolongan_pertama': 'Pertolongan pertama',
  'sitasi_rag': 'Sitasi Kemenkes',
  'penyimpanan': 'Penyimpanan rekaman',
};

const _statusLabels = {
  'ok': 'Selesai',
  'skipped': 'Dilewati',
  'warning': 'Perlu perhatian',
};

/// Menampilkan langkah analisis yang benar-benar dijalankan agar hasil dapat ditelusuri.
class ScanTracePanel extends StatelessWidget {
  const ScanTracePanel({super.key, required this.steps});

  final List<ScanTraceStepEntity> steps;

  @override
  Widget build(BuildContext context) {
    if (steps.isEmpty) return const SizedBox.shrink();
    final theme = Theme.of(context);
    return ExpansionTile(
      tilePadding: EdgeInsets.zero,
      title: Text('Langkah analisis (${steps.length})'),
      childrenPadding: const EdgeInsets.only(bottom: 8),
      children: [
        for (final step in steps)
          Padding(
            padding: const EdgeInsets.only(bottom: 6),
            child: Text.rich(
              TextSpan(
                style: theme.textTheme.bodySmall,
                children: [
                  TextSpan(
                    text:
                        '${step.index}. ${_stepLabels[step.name] ?? step.name} ',
                    style: const TextStyle(fontWeight: FontWeight.w600),
                  ),
                  TextSpan(
                    text: '[${_statusLabels[step.status] ?? step.status}]',
                  ),
                  if (step.detail.isNotEmpty)
                    TextSpan(text: ' — ${step.detail}'),
                ],
              ),
            ),
          ),
      ],
    );
  }
}
