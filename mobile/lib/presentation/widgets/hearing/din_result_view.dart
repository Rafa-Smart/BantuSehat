import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../state/healty_app_state.dart';
import '../../../domain/services/digits_in_noise_service.dart';
import '../screening_charts.dart';
import '../screening_flow_shell.dart';

/// Kartu hasil Digits-in-Noise; setara `din-result-view.tsx` (web).
class DinResultView extends StatelessWidget {
  final DinSummary summary;
  final bool saving;
  final String? saveError;
  final String? measurementId;
  final VoidCallback onRetrySave;
  final VoidCallback onRetake;
  final HealtyAppState appState;

  const DinResultView({
    super.key,
    required this.summary,
    required this.saving,
    required this.saveError,
    required this.measurementId,
    required this.onRetrySave,
    required this.onRetake,
    required this.appState,
  });

  @override
  Widget build(BuildContext context) {
    final status = switch (summary.band) {
      'good' => IndicativeStatus.normal,
      'monitor' => IndicativeStatus.monitor,
      _ => IndicativeStatus.consult,
    };
    final accentColor = switch (summary.band) {
      'good' => AppColors.kemenkesGreen,
      'monitor' => AppColors.amber600,
      _ => AppColors.triageRed,
    };
    final interp = switch (summary.band) {
      'good' =>
        'Respons pada tugas 12 triplet ini berada di rentang SNR relatif ${summary.srtRelDb} dB. Tugas belum tervalidasi dan hasil ini tidak menyingkirkan gangguan pendengaran.',
      'monitor' =>
        'Respons pada tugas ini berada di rentang SNR relatif ${summary.srtRelDb} dB. Ulangi hanya sebagai perbandingan pribadi; hasil bukan audiometri.',
      _ =>
        'Respons pada tugas ini memerlukan SNR relatif ${summary.srtRelDb} dB. Pertimbangkan pemeriksaan audiologi, terutama bila ada keluhan.',
    };

    return ScreeningResultCard(
      title: 'Hasil Indikatif Digits-in-Noise (DIN)',
      status: status,
      reliability: ReliabilityGrade.medium,
      reliabilityNote:
          '${summary.trials} triplet selesai · konsistensi sesi bukan bukti akurasi',
      metrics: [
        ScreeningMetricTile(
          label: 'Skor internal aplikasi (bukan norma klinis)',
          value: '${summary.indicativeScore0To100}/100',
          sublabel: 'Berbasis SRT-50',
          accentColor: accentColor,
        ),
        ScreeningMetricTile(
          label: 'SRT-50 Relatif',
          value: '${summary.srtRelDb} dB',
          sublabel: 'Skala aplikasi; bukan dB HL atau norma audiometri',
        ),
        ScreeningMetricTile(
          label: 'Triplet Benar',
          value: '${summary.correctTriplets}/${summary.trials}',
          sublabel: '3 angka tepat',
        ),
      ],
      chart: SparklineTrendChart(
        title: 'Lintasan Adaptif SNR (12 Triplet)',
        values: summary.snrTrajectory,
        unit: 'dB rel',
        color: AppColors.teal700,
      ),
      interpretation: interp,
      whenToSeeDoctor: 'Bila Anda sering kesulitan menangkap percakapan, atau pendengaran turun mendadak/asimetris, minta pemeriksaan tenaga kesehatan. Hasil ini tidak menyingkirkan gangguan pendengaran.',
      shareableSummary:
          'BantuSehat · Tugas Digits-in-Noise eksploratif\n'
          'SRT relatif aplikasi: ${summary.srtRelDb} dB rel | ${summary.trials} triplet. Bukan hasil audiometri.',
      saving: saving,
      saveError: saveError,
      onRetrySave: onRetrySave,
      onRetake: onRetake,
      appState: appState,
      chatHandoff: EarlyDetectionChatHandoff(
        instrumentTab: 'digits_in_noise',
        instrumentLabel: 'Tes Digits-in-Noise (12 Triplet)',
        summary:
            'Skor ${summary.indicativeScore0To100}/100 · SRT-50 ${summary.srtRelDb} dB rel (${summary.correctTriplets}/${summary.trials})',
        measurementId: measurementId,
      ),
    );
  }
}
