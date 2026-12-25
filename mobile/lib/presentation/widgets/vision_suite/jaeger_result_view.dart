import 'dart:math';

import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../domain/services/vision_suite_service.dart';
import '../../state/healty_app_state.dart';
import '../screening_flow_shell.dart';

/// Kartu hasil baca dekat Jaeger; setara jaeger-result-view.tsx (web).
class JaegerResultView extends StatelessWidget {
  final int? jaegerLeftBest;
  final String? jaegerMeasurementId;
  final int? jaegerRightBest;
  final String? saveError;
  final double? savedPixelsPerMm;
  final bool saving;
  final VoidCallback onRetrySave;
  final VoidCallback onRetake;
  final HealtyAppState appState;

  const JaegerResultView({
    super.key,
    required this.jaegerLeftBest,
    required this.jaegerMeasurementId,
    required this.jaegerRightBest,
    required this.saveError,
    required this.savedPixelsPerMm,
    required this.saving,
    required this.onRetrySave,
    required this.onRetake,
    required this.appState,
  });

  @override
  Widget build(BuildContext context) {
    final rBest = jaegerRightBest;
    final lBest = jaegerLeftBest;
    final rLabel = rBest == null ? '> J14' : 'J$rBest';
    final lLabel = lBest == null ? '> J14' : 'J$lBest';
    final worstVal = (rBest == null || lBest == null)
        ? null
        : max(rBest, lBest);
    final worstLabel = worstVal == null ? '> J14' : 'J$worstVal';
    final status = (rBest != null && lBest != null && rBest <= 2 && lBest <= 2)
        ? IndicativeStatus.normal
        : (rBest != null && lBest != null && rBest <= 5 && lBest <= 5)
        ? IndicativeStatus.monitor
        : IndicativeStatus.consult;
    final interp = switch (status) {
      IndicativeStatus.normal =>
        'Kedua mata bisa membaca tulisan dekat sampai ukuran kecil (Ka $rLabel, Ki $lLabel) dan pertanyaan kalimat terjawab benar. Tetap periksakan bila mata cepat lelah.',
      IndicativeStatus.monitor =>
        'Kemampuan membaca dekat (Ka $rLabel, Ki $lLabel) sedikit berkurang pada huruf kecil. Pastikan jarak baca sekitar 35 cm dan cahaya cukup, atau periksakan ukuran kacamata (refraksi).',
      IndicativeStatus.consult =>
        'Anda kesulitan membaca tulisan dekat (Ka $rLabel, Ki $lLabel) bahkan pada huruf sedang/besar. Ini sering berkaitan dengan mata tua (presbiopia) atau kebutuhan kacamata baca; periksakan ke dokter mata atau optometris.',
    };
    return ScreeningResultCard(
      title: 'Hasil Tes Baca Dekat (Tes Awal)',
      status: status,
      reliability: savedPixelsPerMm != null
          ? ReliabilityGrade.high
          : ReliabilityGrade.medium,
      reliabilityNote: savedPixelsPerMm != null
          ? 'Ukuran layar sudah disesuaikan dengan kartu; jawaban kalimat dicek'
          : 'Ukuran layar disesuaikan cepat; bukan ukuran baca dekat resmi',
      metrics: [
        ScreeningMetricTile(
          label: 'Ukuran Terburuk',
          value: worstLabel,
          sublabel: worstVal != null
              ? (jaegerPassages[worstVal]?.mEquivalent ?? '')
              : 'Tidak terbaca di J14',
          accentColor: status == IndicativeStatus.normal
              ? AppColors.kemenkesGreen
              : status == IndicativeStatus.monitor
              ? AppColors.amber600
              : AppColors.triageRed,
        ),
        ScreeningMetricTile(
          label: 'Mata Kanan',
          value: rLabel,
          sublabel: rBest != null
              ? (jaegerPassages[rBest]?.mEquivalent ?? '')
              : 'Di atas J14',
        ),
        ScreeningMetricTile(
          label: 'Mata Kiri',
          value: lLabel,
          sublabel: lBest != null
              ? (jaegerPassages[lBest]?.mEquivalent ?? '')
              : 'Di atas J14',
        ),
      ],
      interpretation: interp,
      whenToSeeDoctor: 'Konsultasikan ke dokter mata jika membaca jarak dekat menyebabkan mata cepat lelah atau buram.',
      shareableSummary: 'Tes baca dekat (Jaeger): Ka $rLabel · Ki $lLabel',
      saving: saving,
      saveError: saveError,
      onRetrySave: onRetrySave,
      onRetake: onRetake,
      appState: appState,
      chatHandoff: EarlyDetectionChatHandoff(
        instrumentTab: 'near_vision_jaeger',
        instrumentLabel: 'Tes Baca Dekat (Jaeger)',
        summary: 'Ka $rLabel · Ki $lLabel',
        measurementId: jaegerMeasurementId,
      ),
    );
  }
}
