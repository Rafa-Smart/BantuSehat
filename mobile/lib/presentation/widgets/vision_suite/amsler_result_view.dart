import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../domain/services/vision_suite_service.dart';
import '../../state/healty_app_state.dart';
import '../screening_flow_shell.dart';

/// Kartu hasil Amsler Grid 20×20; setara amsler-result-view.tsx (web).
class AmslerResultView extends StatelessWidget {
  final Map<String, AmslerMarkType> amslerLeftMarks;
  final String? amslerMeasurementId;
  final Map<String, AmslerMarkType> amslerRightMarks;
  final bool amslerUsesLens;
  final String? saveError;
  final bool saving;
  final VoidCallback onRetrySave;
  final VoidCallback onRetake;
  final HealtyAppState appState;

  const AmslerResultView({
    super.key,
    required this.amslerLeftMarks,
    required this.amslerMeasurementId,
    required this.amslerRightMarks,
    required this.amslerUsesLens,
    required this.saveError,
    required this.saving,
    required this.onRetrySave,
    required this.onRetake,
    required this.appState,
  });

  @override
  Widget build(BuildContext context) {
    final rightSum = summarizeAmslerGrid(amslerRightMarks);
    final leftSum = summarizeAmslerGrid(amslerLeftMarks);
    final totalMarked = rightSum.markedCount + leftSum.markedCount;
    final status = totalMarked == 0
        ? IndicativeStatus.normal
        : IndicativeStatus.consult;
    final interp = totalMarked == 0
        ? 'Tidak ada garis bengkok atau bagian hilang yang Anda tandai di kedua mata. Ulangi secara berkala, terutama bila Anda berisiko gangguan pusat penglihatan (makula).'
        : 'Ada bagian yang Anda tandai (Kanan: ${rightSum.markedCount} sel, Kiri: ${leftSum.markedCount} sel). Garis bergelombang atau bagian hilang di pusat penglihatan perlu diperiksa dokter spesialis mata.';
    return ScreeningResultCard(
      title: 'Hasil Tes Garis Kisi untuk Pusat Penglihatan (Amsler 20×20)',
      status: status,
      reliability: ReliabilityGrade.medium,
      reliabilityNote:
          'Berdasarkan tanda yang Anda buat di kisi 20×20, jarak sekitar 30 cm',
      metrics: [
        ScreeningMetricTile(
          label: 'Mata Kanan',
          value: rightSum.isNormal ? 'Normal' : '${rightSum.markedCount} sel',
          sublabel: rightSum.isNormal
              ? '0% terpengaruh'
              : '${rightSum.affectedPct}% grid',
          accentColor: rightSum.isNormal
              ? AppColors.kemenkesGreen
              : AppColors.triageRed,
        ),
        ScreeningMetricTile(
          label: 'Mata Kiri',
          value: leftSum.isNormal ? 'Normal' : '${leftSum.markedCount} sel',
          sublabel: leftSum.isNormal
              ? '0% terpengaruh'
              : '${leftSum.affectedPct}% grid',
          accentColor: leftSum.isNormal
              ? AppColors.kemenkesGreen
              : AppColors.triageRed,
        ),
        ScreeningMetricTile(
          label: 'Memakai Kacamata',
          value: amslerUsesLens ? 'Dipakai' : 'Tidak',
          sublabel: 'Saat tes',
        ),
      ],
      interpretation: interp,
      whenToSeeDoctor: 'Segera konsultasi ke dokter mata bila garis lurus tampak bergelombang, terputus, atau muncul bercak gelap mendadak di pusat penglihatan.',
      shareableSummary:
          'Garis kisi Amsler 20×20: Ka ${rightSum.isNormal ? "Normal" : "${rightSum.markedCount} sel"} · Ki ${leftSum.isNormal ? "Normal" : "${leftSum.markedCount} sel"}',
      saving: saving,
      saveError: saveError,
      onRetrySave: onRetrySave,
      onRetake: onRetake,
      appState: appState,
      chatHandoff: EarlyDetectionChatHandoff(
        instrumentTab: 'amsler_grid',
        instrumentLabel: 'Tes Garis Kisi (Amsler 20×20)',
        summary:
            'Ka ${rightSum.isNormal ? 'Normal' : '${rightSum.markedCount} sel'} · Ki ${leftSum.isNormal ? 'Normal' : '${leftSum.markedCount} sel'}',
        measurementId: amslerMeasurementId,
      ),
    );
  }
}
