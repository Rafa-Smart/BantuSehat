import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../domain/services/motor_assessment_service.dart';
import '../../state/healty_app_state.dart';
import '../screening_charts.dart';
import '../screening_flow_shell.dart';

/// Kartu hasil finger tapping; setara motor-tapping-result.tsx (web).
class TappingResultView extends StatelessWidget {
  final TappingSummary activeSummary;
  final double? asym;
  final String? lastInstrumentId;
  final String? lastMeasurementId;
  final String? saveError;
  final bool saving;
  final String tapHand;
  final VoidCallback onRetrySave;
  final VoidCallback onRetake;
  final HealtyAppState appState;

  const TappingResultView({
    super.key,
    required this.activeSummary,
    required this.asym,
    required this.lastInstrumentId,
    required this.lastMeasurementId,
    required this.saveError,
    required this.saving,
    required this.tapHand,
    required this.onRetrySave,
    required this.onRetake,
    required this.appState,
  });

  @override
  Widget build(BuildContext context) {
    return ScreeningResultCard(
      title:
          'Hasil Tes Ketuk Jari (${tapHand == "right" ? "Tangan Kanan" : "Tangan Kiri"})',
      status:
          activeSummary.fatigueRatio <= 1.25 &&
              activeSummary.hesitationCount <= 1
          ? IndicativeStatus.normal
          : IndicativeStatus.monitor,
      reliability: activeSummary.totalTaps >= 12
          ? ReliabilityGrade.high
          : ReliabilityGrade.medium,
      reliabilityNote:
          'Dihitung dari kecepatan ketuk per 2 detik, kelelahan & jeda ragu-ragu',
      metrics: [
        ScreeningMetricTile(
          label: 'Jumlah & Kecepatan',
          value: '${activeSummary.totalTaps} ketukan',
          sublabel: '${activeSummary.frequencyHz} Hz',
        ),
        ScreeningMetricTile(
          label: 'Kestabilan Jeda Ketuk',
          value: '${activeSummary.itiCvPct}%',
          sublabel: 'Rata-rata ${activeSummary.meanItiMs} ms',
        ),
        ScreeningMetricTile(
          label: 'Tanda Kelelahan',
          value: '${activeSummary.fatigueRatio}×',
          sublabel:
              'Kemiringan ${activeSummary.fatigueSlopePerBin} · ${activeSummary.hesitationCount} jeda ragu-ragu',
        ),
        if (asym != null)
          ScreeningMetricTile(
            label: 'Beda Kanan/Kiri',
            value: '$asym%',
            accentColor: asym! > 20
                ? AppColors.triageYellow
                : AppColors.triageGreen,
          ),
      ],
      chart: BarComparisonChart(
        title: 'Kecepatan Ketuk per 2 Detik (Kurva Kelelahan)',
        items: [
          for (var i = 0; i < 5; i++)
            BarChartItem(
              label: '${i * 2}–${(i + 1) * 2} detik',
              value:
                  (activeSummary.binCounts5.length > i
                          ? activeSummary.binCounts5[i]
                          : 0)
                      .toDouble(),
              maxValue: math
                  .max(
                    10,
                    activeSummary.binCounts5.isEmpty
                        ? 10
                        : activeSummary.binCounts5.reduce(math.max),
                  )
                  .toDouble(),
              valueText:
                  '${activeSummary.binCounts5.length > i ? activeSummary.binCounts5[i] : 0} ketukan',
              color: i < 2
                  ? AppColors.sky600
                  : (i < 4 ? AppColors.teal700 : AppColors.navy700),
            ),
        ],
      ),
      interpretation:
          'Anda mencapai ${activeSummary.totalTaps} ketukan dalam 10 detik (${activeSummary.frequencyHz} Hz), '
          'tanda kelelahan ${activeSummary.fatigueRatio}×, dan ${activeSummary.hesitationCount} jeda ragu-ragu.',
      whenToSeeDoctor: 'Periksakan ke dokter saraf bila gerakan jari terasa kaku, makin lama makin lambat, atau sangat tidak seimbang kiri dan kanan.',
      shareableSummary:
          'BantuSehat · Ketuk Jari ($tapHand): ${activeSummary.totalTaps} ketukan (${activeSummary.frequencyHz} Hz)',
      saving: saving,
      saveError: saveError,
      onRetrySave: onRetrySave,
      appState: appState,
      chatHandoff: EarlyDetectionChatHandoff(
        instrumentTab: 'finger_tapping',
        instrumentLabel: 'Tes Ketuk Jari',
        summary:
            'Ketuk Jari (${tapHand == 'right' ? 'Tangan Kanan' : 'Tangan Kiri'}): ${activeSummary.totalTaps} ketukan (${activeSummary.frequencyHz} Hz), tanda kelelahan ${activeSummary.fatigueRatio}×, ${activeSummary.hesitationCount} jeda ragu-ragu.',
        measurementId: lastInstrumentId == 'finger_tapping'
            ? lastMeasurementId
            : null,
      ),
      onRetake: onRetake,
    );
  }
}
