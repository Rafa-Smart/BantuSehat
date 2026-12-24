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
        'Pada 12 set angka ini, Anda masih bisa menangkap angka saat bising ${summary.srtRelDb} dB lebih keras/pelan dari angka (SNR). Tes ini belum teruji dan tidak bisa memastikan pendengaran Anda normal.',
      'monitor' =>
        'Anda masih bisa menangkap angka saat bising ${summary.srtRelDb} dB lebih keras/pelan dari angka (SNR). Ulangi hanya untuk perbandingan pribadi; ini bukan tes pendengaran resmi.',
      _ =>
        'Anda baru bisa menangkap angka saat bising ${summary.srtRelDb} dB lebih keras/pelan dari angka (SNR). Sebaiknya periksakan pendengaran (audiologi), terutama bila ada keluhan.',
    };

    return ScreeningResultCard(
      title: 'Hasil Tes Angka dalam Bising (Perkiraan Awal)',
      status: status,
      reliability: ReliabilityGrade.medium,
      reliabilityNote:
          '${summary.trials} set selesai · jawaban konsisten belum tentu hasil tepat',
      metrics: [
        ScreeningMetricTile(
          label: 'Skor aplikasi (bukan nilai acuan medis)',
          value: '${summary.indicativeScore0To100}/100',
          sublabel: 'Batas dengar angka (SRT-50)',
          accentColor: accentColor,
        ),
        ScreeningMetricTile(
          label: 'SRT-50 Relatif',
          value: '${summary.srtRelDb} dB',
          sublabel: 'Skala aplikasi; bukan satuan resmi (dB HL)',
        ),
        ScreeningMetricTile(
          label: 'Set Benar',
          value: '${summary.correctTriplets}/${summary.trials}',
          sublabel: '3 angka tepat',
        ),
      ],
      chart: SparklineTrendChart(
        title: 'Perubahan Tingkat Bising per Set (12 Set)',
        values: summary.snrTrajectory,
        unit: 'dB rel',
        color: AppColors.teal700,
      ),
      interpretation: interp,
      whenToSeeDoctor: 'Bila Anda sering sulit menangkap percakapan, atau pendengaran turun mendadak atau hanya di satu sisi, periksakan ke tenaga kesehatan. Hasil ini tidak bisa memastikan pendengaran Anda normal.',
      shareableSummary:
          'BantuSehat · Tes Angka dalam Bising (tes awal)\n'
          'Batas dengar angka (SRT): ${summary.srtRelDb} dB rel | ${summary.trials} set. Bukan tes pendengaran resmi.',
      saving: saving,
      saveError: saveError,
      onRetrySave: onRetrySave,
      onRetake: onRetake,
      appState: appState,
      chatHandoff: EarlyDetectionChatHandoff(
        instrumentTab: 'digits_in_noise',
        instrumentLabel: 'Tes Angka dalam Bising',
        summary:
            'Skor ${summary.indicativeScore0To100}/100 · SRT-50 ${summary.srtRelDb} dB rel (${summary.correctTriplets}/${summary.trials})',
        measurementId: measurementId,
      ),
    );
  }
}
