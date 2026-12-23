import 'dart:math';

import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../state/healty_app_state.dart';
import '../screening_charts.dart';
import '../screening_flow_shell.dart';

/// Kartu hasil sensitivitas kontras; setara contrast-result-view.tsx (web).
class ContrastResultView extends StatelessWidget {
  final double csLeftLogCs;
  final List<int> csLeftTriplets;
  final String? csMeasurementId;
  final double csRightLogCs;
  final List<int> csRightTriplets;
  final String? saveError;
  final bool saving;
  final VoidCallback onRetrySave;
  final VoidCallback onRetake;
  final HealtyAppState appState;

  const ContrastResultView({
    super.key,
    required this.csLeftLogCs,
    required this.csLeftTriplets,
    required this.csMeasurementId,
    required this.csRightLogCs,
    required this.csRightTriplets,
    required this.saveError,
    required this.saving,
    required this.onRetrySave,
    required this.onRetake,
    required this.appState,
  });

  @override
  Widget build(BuildContext context) {
    final minLogCs = min(csRightLogCs, csLeftLogCs);
    final status = minLogCs >= 1.50
        ? IndicativeStatus.normal
        : minLogCs >= 1.20
        ? IndicativeStatus.monitor
        : IndicativeStatus.consult;
    final interp = switch (status) {
      IndicativeStatus.normal =>
        'Skor kontras aplikasi kedua mata (Ka ${csRightLogCs.toStringAsFixed(2)}, Ki ${csLeftLogCs.toStringAsFixed(2)}) berada pada rentang baik (≥ 1.50). Tetap periksa mata bila pandangan terasa berkabut atau silau.',
      IndicativeStatus.monitor =>
        'Salah satu mata mencatat sensitivitas kontras ${csRightLogCs < csLeftLogCs ? "Kanan" : "Kiri"} (${minLogCs.toStringAsFixed(2)}) sedikit menurun (1.20–1.49). Ulangi di ruangan dengan pencahayaan merata tanpa silau layar.',
      IndicativeStatus.consult =>
        'Sensitivitas kontras di salah satu mata (${minLogCs.toStringAsFixed(2)}) berada di bawah ambang 1.20. Kondisi ini dapat menyertai kekeruhan lensa atau gangguan retina/saraf optik; periksakan ke dokter mata.',
    };
    return ScreeningResultCard(
      title: 'Tugas Persepsi Kontras (Eksploratif)',
      status: status,
      reliability: ReliabilityGrade.medium,
      reliabilityNote: 'Jawaban tugas layar; bukan pengukuran kontras klinis',
      metrics: [
        ScreeningMetricTile(
          label: 'Mata Kanan',
          value: '${csRightLogCs.toStringAsFixed(2)} logCS',
          sublabel: '${csRightTriplets.length} triplet',
          accentColor: csRightLogCs >= 1.50
              ? AppColors.kemenkesGreen
              : csRightLogCs >= 1.20
              ? AppColors.amber600
              : AppColors.triageRed,
        ),
        ScreeningMetricTile(
          label: 'Mata Kiri',
          value: '${csLeftLogCs.toStringAsFixed(2)} logCS',
          sublabel: '${csLeftTriplets.length} triplet',
          accentColor: csLeftLogCs >= 1.50
              ? AppColors.kemenkesGreen
              : csLeftLogCs >= 1.20
              ? AppColors.amber600
              : AppColors.triageRed,
        ),
      ],
      chart: BarComparisonChart(
        title: 'Skor tugas aplikasi per mata',
        items: [
          BarChartItem(
            label: 'Mata Kanan',
            value: csRightLogCs,
            maxValue: 2.1,
            valueText: csRightLogCs.toStringAsFixed(2),
            color: AppColors.sky600,
          ),
          BarChartItem(
            label: 'Mata Kiri',
            value: csLeftLogCs,
            maxValue: 2.1,
            valueText: csLeftLogCs.toStringAsFixed(2),
            color: AppColors.navy700,
          ),
        ],
      ),
      interpretation: interp,
      whenToSeeDoctor: 'Periksakan ke tenaga kesehatan mata jika penglihatan terasa berkabut, silau di malam hari, atau warna tampak berubah.',
      shareableSummary:
          'Tugas Persepsi Kontras BantuSehat: Ka ${csRightLogCs.toStringAsFixed(2)} · Ki ${csLeftLogCs.toStringAsFixed(2)}',
      saving: saving,
      saveError: saveError,
      onRetrySave: onRetrySave,
      onRetake: onRetake,
      appState: appState,
      chatHandoff: EarlyDetectionChatHandoff(
        instrumentTab: 'contrast_sensitivity',
        instrumentLabel: 'Tes Sensitivitas Kontras',
        summary:
            'Ka ${csRightLogCs.toStringAsFixed(2)} logCS · Ki ${csLeftLogCs.toStringAsFixed(2)} logCS',
        measurementId: csMeasurementId,
      ),
    );
  }
}
