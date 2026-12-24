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
      IndicativeStatus.normal => 'Seluruh stimulus di keempat kuadran terdeteksi baik pada kedua mata dengan fiksasi stabil. Tetap periksa mata rutin terutama bila memiliki faktor risiko glaukoma.',
      IndicativeStatus.monitor =>
        'Terdapat $totalMissed stimulus yang terlewat atau kehilangan fiksasi ($totalFixLoss). Coba ulangi di ruangan redup sambil menjaga pandangan tetap lurus ke tanda + tengah.',
      IndicativeStatus.consult =>
        'Terdapat $totalMissed stimulus terlewat (Ka ${r.missedCount}/${r.totalStimuli}, Ki ${l.missedCount}/${l.totalStimuli}). Temuan ini perlu dikonfirmasi dengan perimetri klinis oleh dokter spesialis mata.',
    };
    return ScreeningResultCard(
      title: 'Tugas Deteksi Stimulus di Layar (Eksploratif)',
      status: status,
      reliability: rel,
      reliabilityNote:
          'FP Ka ${r.falsePositives} / Ki ${l.falsePositives} · Fixation Loss Ka ${r.fixationLosses} / Ki ${l.fixationLosses}',
      metrics: [
        ScreeningMetricTile(
          label: 'Total Stimulus Terlewat',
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
          sublabel: 'RT ${r.medianRtMs ?? 0} ms',
        ),
        ScreeningMetricTile(
          label: 'Terlewat Kiri',
          value: '${l.missedCount}/${l.totalStimuli}',
          sublabel: 'RT ${l.medianRtMs ?? 0} ms',
        ),
      ],
      chart: QuadrantHeatmapChart(
        title: 'Peta Persentase Terlihat Per Kuadran',
        rightSeenRatio: r.seenRatioByQuadrant,
        leftSeenRatio: l.seenRatioByQuadrant,
      ),
      interpretation: interp,
      whenToSeeDoctor: 'Segera periksa dokter mata bila lapang pandang terasa menyempit atau memiliki riwayat glaukoma.',
      shareableSummary:
          'Lapang Pandang 20-Trial: Ka terlewat ${r.missedCount}/${r.totalStimuli}, Ki terlewat ${l.missedCount}/${l.totalStimuli} (Reliabilitas: ${reliabilityLabel(rel)}).',
      saving: saving,
      saveError: saveError,
      onRetrySave: onRetrySave,
      onRetake: onRetake,
      appState: appState,
      chatHandoff: EarlyDetectionChatHandoff(
        instrumentTab: 'visual_field_screening',
        instrumentLabel: 'Skrining Lapang Pandang (20 Trial)',
        summary:
            'Total terlewat $totalMissed (Ka ${r.missedCount}/${r.totalStimuli}, Ki ${l.missedCount}/${l.totalStimuli})',
        measurementId: vfMeasurementId,
      ),
    );
  }
}
