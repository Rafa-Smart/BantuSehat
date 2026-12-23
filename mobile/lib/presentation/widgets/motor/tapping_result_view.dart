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
          'Hasil Finger Tapping (${tapHand == "right" ? "Tangan Kanan" : "Tangan Kiri"})',
      status:
          activeSummary.fatigueRatio <= 1.25 &&
              activeSummary.hesitationCount <= 1
          ? IndicativeStatus.normal
          : IndicativeStatus.monitor,
      reliability: activeSummary.totalTaps >= 12
          ? ReliabilityGrade.high
          : ReliabilityGrade.medium,
      reliabilityNote:
          '5-bin tempo 2 detik · deteksi hesitasi & penurunan kecepatan',
      metrics: [
        ScreeningMetricTile(
          label: 'Total & Laju',
          value: '${activeSummary.totalTaps} tap',
          sublabel: '${activeSummary.frequencyHz} Hz',
        ),
        ScreeningMetricTile(
          label: 'Variabilitas ITI',
          value: '${activeSummary.itiCvPct}%',
          sublabel: 'Rerata ${activeSummary.meanItiMs} ms',
        ),
        ScreeningMetricTile(
          label: 'Rasio Kelelahan',
          value: '${activeSummary.fatigueRatio}×',
          sublabel:
              'Slope ${activeSummary.fatigueSlopePerBin} · ${activeSummary.hesitationCount} hesitasi',
        ),
        if (asym != null)
          ScreeningMetricTile(
            label: 'Asimetri Ka/Ki',
            value: '$asym%',
            accentColor: asym! > 20
                ? AppColors.triageYellow
                : AppColors.triageGreen,
          ),
      ],
      chart: BarComparisonChart(
        title: 'Distribusi Tempo Ketukan per 2 Detik (Kurva Kelelahan)',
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
                  '${activeSummary.binCounts5.length > i ? activeSummary.binCounts5[i] : 0} tap',
              color: i < 2
                  ? AppColors.sky600
                  : (i < 4 ? AppColors.teal700 : AppColors.navy700),
            ),
        ],
      ),
      interpretation:
          'Mencapai ${activeSummary.totalTaps} ketukan dalam 10 detik (${activeSummary.frequencyHz} Hz), '
          'rasio kelelahan ${activeSummary.fatigueRatio}×, dan ${activeSummary.hesitationCount} hesitasi.',
      whenToSeeDoctor: 'Konsultasikan ke dokter saraf bila gerakan jari terasa kaku, melambat progresif, atau sangat tidak seimbang kiri vs kanan.',
      shareableSummary:
          'BantuSehat · Finger Tapping ($tapHand): ${activeSummary.totalTaps} tap (${activeSummary.frequencyHz} Hz)',
      saving: saving,
      saveError: saveError,
      onRetrySave: onRetrySave,
      appState: appState,
      chatHandoff: EarlyDetectionChatHandoff(
        instrumentTab: 'finger_tapping',
        instrumentLabel: 'Finger Tapping',
        summary:
            'Finger Tapping (${tapHand == 'right' ? 'Tangan Kanan' : 'Tangan Kiri'}): ${activeSummary.totalTaps} ketukan (${activeSummary.frequencyHz} Hz), rasio kelelahan ${activeSummary.fatigueRatio}×, ${activeSummary.hesitationCount} hesitasi.',
        measurementId: lastInstrumentId == 'finger_tapping'
            ? lastMeasurementId
            : null,
      ),
      onRetake: onRetake,
    );
  }
}
