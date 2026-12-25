import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../domain/services/motor_assessment_service.dart';
import '../../state/healty_app_state.dart';
import '../screening_flow_shell.dart';

/// Kartu hasil spiral Archimedes; setara motor-spiral-result.tsx (web).
class SpiralResultView extends StatelessWidget {
  final SpiralSummary activeSummary;
  final double? asym;
  final String? lastInstrumentId;
  final String? lastMeasurementId;
  final String? saveError;
  final bool saving;
  final String spiralHand;
  final int spiralLeftPointCount;
  final int spiralRightPointCount;
  final VoidCallback onRetrySave;
  final VoidCallback onRetake;
  final HealtyAppState appState;

  const SpiralResultView({
    super.key,
    required this.activeSummary,
    required this.asym,
    required this.lastInstrumentId,
    required this.lastMeasurementId,
    required this.saveError,
    required this.saving,
    required this.spiralHand,
    required this.spiralLeftPointCount,
    required this.spiralRightPointCount,
    required this.onRetrySave,
    required this.onRetake,
    required this.appState,
  });

  @override
  Widget build(BuildContext context) {
    return ScreeningResultCard(
      title:
          'Hasil Tes Gambar Spiral (${spiralHand == "right" ? "Tangan Kanan" : "Tangan Kiri"})',
      status: activeSummary.meanRadialErrorPx <= 12
          ? IndicativeStatus.normal
          : IndicativeStatus.monitor,
      reliability:
          (spiralHand == 'right'
                  ? spiralRightPointCount
                  : spiralLeftPointCount) >=
              40
          ? ReliabilityGrade.high
          : ReliabilityGrade.medium,
      reliabilityNote: 'Dihitung dari pola putaran garis yang Anda gambar',
      metrics: [
        ScreeningMetricTile(
          label: 'Rata-rata Simpangan',
          value: '${activeSummary.meanRadialErrorPx} px',
          sublabel: 'RMS ${activeSummary.rmsRadialErrorPx} px',
        ),
        ScreeningMetricTile(
          label: 'Getaran Paling Kuat',
          value: activeSummary.dominantTremorHz > 0
              ? '${activeSummary.dominantTremorHz} Hz'
              : '—',
          sublabel:
              'Pita 3–12 Hz: ${(activeSummary.tremorBandRatio * 100).round()}%',
        ),
        ScreeningMetricTile(
          label: 'Kestabilan Kecepatan',
          value: '${activeSummary.speedCvPct}%',
          sublabel: '${activeSummary.meanSpeedPxPerSec} px/dtk',
        ),
        if (asym != null)
          ScreeningMetricTile(
            label: 'Beda Kanan/Kiri',
            value: '$asym%',
            accentColor: asym! > 25
                ? AppColors.triageYellow
                : AppColors.triageGreen,
          ),
      ],
      interpretation:
          'Rata-rata simpangan garis ${activeSummary.meanRadialErrorPx} px (RMS ${activeSummary.rmsRadialErrorPx} px) '
          'dengan getaran paling kuat pada ${activeSummary.dominantTremorHz} Hz (persentase getaran ${(activeSummary.tremorBandRatio * 100).round()}%).',
      whenToSeeDoctor: 'Periksakan ke dokter saraf bila getaran tangan mengganggu aktivitas harian seperti menulis atau memegang gelas.',
      shareableSummary:
          'BantuSehat · Gambar Spiral ($spiralHand): Simpangan ${activeSummary.meanRadialErrorPx} px, Getaran ${activeSummary.dominantTremorHz} Hz',
      saving: saving,
      saveError: saveError,
      onRetrySave: onRetrySave,
      appState: appState,
      chatHandoff: EarlyDetectionChatHandoff(
        instrumentTab: 'spiral_drawing',
        instrumentLabel: 'Tes Gambar Spiral',
        summary:
            'Gambar Spiral (${spiralHand == 'right' ? 'Tangan Kanan' : 'Tangan Kiri'}): Simpangan ${activeSummary.meanRadialErrorPx} px (RMS ${activeSummary.rmsRadialErrorPx} px), Getaran ${activeSummary.dominantTremorHz} Hz, Pita 3–12 Hz ${(activeSummary.tremorBandRatio * 100).round()}%.',
        measurementId: lastInstrumentId == 'spiral_drawing'
            ? lastMeasurementId
            : null,
      ),
      onRetake: onRetake,
    );
  }
}
