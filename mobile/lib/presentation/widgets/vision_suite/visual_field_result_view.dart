import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../domain/services/vision_suite_service.dart';
import '../../state/healty_app_state.dart';
import '../screening_charts.dart';
import '../screening_flow_shell.dart';

/// Kartu hasil skrining lapang pandang; setara visual-field-result-view.tsx (web).
class VisualFieldResultView extends StatelessWidget {
  final String? saveError;
  final bool saving;
  final VisualFieldSummary? vfLeftSummary;
  final String? vfMeasurementId;
  final VisualFieldSummary? vfRightSummary;
  final VoidCallback onRetrySave;
  final VoidCallback onRetake;
  final HealtyAppState appState;

  const VisualFieldResultView({
    super.key,
    required this.saveError,
    required this.saving,
    required this.vfLeftSummary,
    required this.vfMeasurementId,
    required this.vfRightSummary,
    required this.onRetrySave,
    required this.onRetake,
    required this.appState,
  });

  @override
  Widget build(BuildContext context) {
    final r = vfRightSummary!;
    final l = vfLeftSummary!;
    final totalMissed = r.missedCount + l.missedCount;
    final totalFixLoss = r.fixationLosses + l.fixationLosses;
    final fixLossRate = totalFixLoss / 4.0;
    final rel = (r.reliabilityGrade == 'low' || l.reliabilityGrade == 'low')
        ? ReliabilityGrade.low
        : (r.reliabilityGrade == 'medium' || l.reliabilityGrade == 'medium')
        ? ReliabilityGrade.medium
        : ReliabilityGrade.high;
    final status = (totalMissed == 0 && fixLossRate <= 0.2)
        ? IndicativeStatus.normal
        : totalMissed <= 2
        ? IndicativeStatus.monitor
        : IndicativeStatus.consult;
    final interp = switch (status) {
      IndicativeStatus.normal => 'Semua titik di keempat sudut terlihat oleh kedua mata, dan pandangan Anda tetap ke tengah. Tetap periksa mata rutin, terutama bila Anda berisiko glaukoma.',
      IndicativeStatus.monitor =>
        'Terdapat $totalMissed titik yang terlewat atau pandangan bergeser dari tengah ($totalFixLoss). Coba ulangi di ruangan redup sambil terus menatap tanda + di tengah.',
      IndicativeStatus.consult =>
        'Terdapat $totalMissed titik terlewat (Ka ${r.missedCount}/${r.totalStimuli}, Ki ${l.missedCount}/${l.totalStimuli}). Hasil ini perlu dipastikan dengan pemeriksaan luas pandangan (perimetri) oleh dokter spesialis mata.',
    };
    return ScreeningResultCard(
      title: 'Hasil Tes Luas Pandangan (Tes Awal)',
      status: status,
      reliability: rel,
      reliabilityNote:
          'Tekan tanpa titik: Ka ${r.falsePositives} / Ki ${l.falsePositives} · Pandangan bergeser: Ka ${r.fixationLosses} / Ki ${l.fixationLosses}',
      metrics: [
        ScreeningMetricTile(
          label: 'Total Titik Terlewat',
          value: '$totalMissed',
          sublabel: 'dari ${r.totalStimuli + l.totalStimuli} paparan',
          accentColor: totalMissed == 0
              ? AppColors.kemenkesGreen
              : totalMissed <= 2
              ? AppColors.amber600
              : AppColors.triageRed,
        ),
        ScreeningMetricTile(
          label: 'Terlewat Kanan',
          value: '${r.missedCount}/${r.totalStimuli}',
          sublabel: 'Reaksi ${r.medianRtMs ?? 0} ms',
        ),
        ScreeningMetricTile(
          label: 'Terlewat Kiri',
          value: '${l.missedCount}/${l.totalStimuli}',
          sublabel: 'Reaksi ${l.medianRtMs ?? 0} ms',
        ),
      ],
      chart: QuadrantHeatmapChart(
        title: 'Persentase Titik Terlihat di Tiap Sudut (Kuadran)',
        rightSeenRatio: r.seenRatioByQuadrant,
        leftSeenRatio: l.seenRatioByQuadrant,
      ),
      interpretation: interp,
      whenToSeeDoctor: 'Segera periksa ke dokter mata bila pandangan samping terasa menyempit atau Anda punya riwayat glaukoma.',
      shareableSummary:
          'Luas pandangan (20 kali): Ka terlewat ${r.missedCount}/${r.totalStimuli}, Ki terlewat ${l.missedCount}/${l.totalStimuli} (Reliabilitas: ${reliabilityLabel(rel)}).',
      saving: saving,
      saveError: saveError,
      onRetrySave: onRetrySave,
      onRetake: onRetake,
      appState: appState,
      chatHandoff: EarlyDetectionChatHandoff(
        instrumentTab: 'visual_field_screening',
        instrumentLabel: 'Tes Luas Pandangan (20 Kali)',
        summary:
            'Total terlewat $totalMissed (Ka ${r.missedCount}/${r.totalStimuli}, Ki ${l.missedCount}/${l.totalStimuli})',
        measurementId: vfMeasurementId,
      ),
    );
  }
}
