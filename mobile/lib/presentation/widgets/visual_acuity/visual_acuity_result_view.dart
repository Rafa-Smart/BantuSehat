import 'dart:math';

import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../domain/entities/health_measurement_entity.dart';
import '../../../domain/services/visual_acuity_staircase.dart';
import '../../state/healty_app_state.dart';
import '../screening_charts.dart';
import '../screening_flow_shell.dart';

/// Kartu hasil ketajaman penglihatan adaptif; setara ResultStage di visual-acuity-screen-stages.tsx (web).
class VisualAcuityResultView extends StatelessWidget {
  final List<HealthMeasurementEntity> history;
  final VisualAcuityStaircase leftStaircase;
  final VisualAcuityEyeSummary? leftSummary;
  final String? measurementId;
  final String optotype;
  final VisualAcuityStaircase rightStaircase;
  final VisualAcuityEyeSummary? rightSummary;
  final String? saveError;
  final bool saving;
  final bool usesLens;
  final VoidCallback onRetrySave;
  final VoidCallback onRetake;
  final HealtyAppState appState;

  const VisualAcuityResultView({
    super.key,
    required this.history,
    required this.leftStaircase,
    required this.leftSummary,
    required this.measurementId,
    required this.optotype,
    required this.rightStaircase,
    required this.rightSummary,
    required this.saveError,
    required this.saving,
    required this.usesLens,
    required this.onRetrySave,
    required this.onRetake,
    required this.appState,
  });

  @override
  Widget build(BuildContext context) {
    final r = rightSummary ?? rightStaircase.summarize();
    final l = leftSummary ?? leftStaircase.summarize();
    final worst = max(r.estimatedLogMar, l.estimatedLogMar);
    final rel = (r.reliabilityGrade == 'low' || l.reliabilityGrade == 'low')
        ? ReliabilityGrade.low
        : (r.reliabilityGrade == 'medium' || l.reliabilityGrade == 'medium')
        ? ReliabilityGrade.medium
        : ReliabilityGrade.high;
    final status = worst >= 0.30
        ? IndicativeStatus.consult
        : (worst < 0.20 && rel != ReliabilityGrade.low)
        ? IndicativeStatus.normal
        : IndicativeStatus.monitor;

    final trendValues = history
        .map((e) => (e.result['right_logmar_estimate'] as num?)?.toDouble())
        .whereType<double>()
        .toList()
        .reversed
        .toList();

    // Teks & ringkasan identik dengan visual-acuity-screen-stages.tsx (web).
    final interpretation = switch (status) {
      IndicativeStatus.consult => 'Estimasi pada salah satu mata mencapai atau melewati ambang tindak lanjut 6/12 (≥0,30 logMAR). Ulangi dengan kondisi jarak 2 meter dan pencahayaan baik, lalu lakukan pemeriksaan mata di Puskesmas/tenaga kesehatan.',
      IndicativeStatus.monitor => 'Estimasi berada di zona pemantauan (0,20–0,29 logMAR atau konsistensi respons sesi rendah). Ulangi tes pada jarak 2 meter yang stabil atau periksa ke tenaga kesehatan bila penglihatan jarak jauh terasa kabur.',
      IndicativeStatus.normal => 'Estimasi kedua mata berada di bawah ambang penurunan bermakna (<0,20 logMAR) dengan konsistensi sesi memadai. Hasil ini tetap bersifat indikatif dan tidak menyingkirkan gangguan mata atau menggantikan pemeriksaan lengkap.',
    };

    final summaryText =
        'Ketajaman Penglihatan (Indikatif): Ka ${r.snellenEquivalent} (${r.estimatedLogMar.toStringAsFixed(2)} logMAR) · Ki ${l.snellenEquivalent} (${l.estimatedLogMar.toStringAsFixed(2)} logMAR) · Optotype: $optotype · Koreksi lensa: ${usesLens ? 'ya' : 'tidak'}';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ScreeningResultCard(
          title: 'Hasil Ketajaman Penglihatan Adaptif',
          status: status,
          reliability: rel,
          reliabilityNote:
              'Konsistensi respons sesi · reversal Ka ${r.reversals}, Ki ${l.reversals}',
          metrics: [
            ScreeningMetricTile(
              label: 'Mata Kanan',
              value: r.snellenEquivalent,
              sublabel: '${r.estimatedLogMar.toStringAsFixed(2)} logMAR',
              accentColor: r.estimatedLogMar >= 0.30
                  ? AppColors.triageRed
                  : r.estimatedLogMar < 0.20
                  ? AppColors.kemenkesGreen
                  : AppColors.amber600,
            ),
            ScreeningMetricTile(
              label: 'Mata Kiri',
              value: l.snellenEquivalent,
              sublabel: '${l.estimatedLogMar.toStringAsFixed(2)} logMAR',
              accentColor: l.estimatedLogMar >= 0.30
                  ? AppColors.triageRed
                  : l.estimatedLogMar < 0.20
                  ? AppColors.kemenkesGreen
                  : AppColors.amber600,
            ),
            ScreeningMetricTile(
              label: 'Total Uji',
              value: '${r.trials + l.trials}',
              sublabel: 'Buram: ${r.unsureCount + l.unsureCount}',
            ),
          ],
          chart: Column(
            children: [
              BarComparisonChart(
                title: 'Perbandingan Ketajaman Relatif (Semakin tinggi semakin tajam)',
                items: [
                  BarChartItem(
                    label: 'Mata Kanan (${r.snellenEquivalent})',
                    value: (1.1 - r.estimatedLogMar).clamp(0.1, 1.2),
                    maxValue: 1.2,
                    valueText: '${r.estimatedLogMar.toStringAsFixed(2)} logMAR',
                    color: AppColors.sky600,
                  ),
                  BarChartItem(
                    label: 'Mata Kiri (${l.snellenEquivalent})',
                    value: (1.1 - l.estimatedLogMar).clamp(0.1, 1.2),
                    maxValue: 1.2,
                    valueText: '${l.estimatedLogMar.toStringAsFixed(2)} logMAR',
                    color: AppColors.navy700,
                  ),
                ],
              ),
              if (trendValues.length >= 2) ...[
                const SizedBox(height: 10),
                SparklineTrendChart(
                  title: 'Tren Estimasi logMAR Mata Kanan (lebih rendah lebih tajam)',
                  values: trendValues,
                  unit: 'logMAR',
                ),
              ],
            ],
          ),
          interpretation: interpretation,
          whenToSeeDoctor: 'Segera cari pertolongan bila penglihatan turun mendadak, mata nyeri hebat, muncul kilatan/bayangan seperti tirai, atau lapang pandang hilang. Hasil tes mandiri yang baik tidak menyingkirkan masalah mata.',
          shareableSummary: summaryText,
          saving: saving,
          saveError: saveError,
          onRetrySave: onRetrySave,
          onRetake: onRetake,
          appState: appState,
          chatHandoff: EarlyDetectionChatHandoff(
            instrumentTab: 'visual_acuity',
            instrumentLabel: 'Ketajaman Penglihatan',
            summary: summaryText,
            measurementId: measurementId,
          ),
        ),
      ],
    );
  }
}
