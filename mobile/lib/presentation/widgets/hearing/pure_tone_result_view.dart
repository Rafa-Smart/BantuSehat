import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../state/healty_app_state.dart';
import '../../../domain/services/hearing_screening_service.dart';
import '../screening_charts.dart';
import '../screening_flow_shell.dart';

/// Kartu hasil Hughson-Westlake; setara `pure-tone-result-view.tsx` (web).
class PureToneResultView extends StatelessWidget {
  final HughsonWestlakeSummary summary;
  final ReliabilityGrade effectiveRel;
  final bool stereoOk;
  final bool saving;
  final String? saveError;
  final String? measurementId;
  final VoidCallback onRetrySave;
  final VoidCallback onRetake;
  final HealtyAppState appState;

  const PureToneResultView({
    super.key,
    required this.summary,
    required this.effectiveRel,
    required this.stereoOk,
    required this.saving,
    required this.saveError,
    required this.measurementId,
    required this.onRetrySave,
    required this.onRetake,
    required this.appState,
  });

  @override
  Widget build(BuildContext context) {
    final totalHeard = summary.rightHeardHz.length + summary.leftHeardHz.length;
    final status =
        (totalHeard == 14 &&
            !summary.asymmetricAlert &&
            effectiveRel != ReliabilityGrade.low)
        ? IndicativeStatus.normal
        : (totalHeard >= 12 && !summary.asymmetricAlert)
        ? IndicativeStatus.monitor
        : IndicativeStatus.consult;
    final relParts = <String>[
      summary.catchTrialsTotal > 0
          ? 'Jawaban konsisten: ${summary.catchTrialsTotal - summary.catchFalsePositives}/${summary.catchTrialsTotal} percobaan hening dijawab benar'
          : 'Volume perangkat, tidak diukur alat (bukan dB HL)',
      if (!stereoOk) 'Earphone kanan belum dicek',
    ];
    // Teks identik dengan pure-tone-result-view.tsx (web).
    final interp =
        '${summarizeHearingOutcome(rightHeardHz: summary.rightHeardHz, leftHeardHz: summary.leftHeardHz, asymmetricAlert: summary.asymmetricAlert)} '
        'Hasil perkiraan; bukan tes pendengaran resmi. Kanan: ${summary.rightHeardHz.isEmpty ? 'tidak ada' : '${summary.rightHeardHz.join(', ')} Hz'} · '
        'Kiri: ${summary.leftHeardHz.isEmpty ? 'tidak ada' : '${summary.leftHeardHz.join(', ')} Hz'}.';

    return ScreeningResultCard(
      title: 'Hasil Tes Nada Pendengaran (Perkiraan Awal)',
      status: status,
      reliability: effectiveRel,
      reliabilityNote: relParts.join(' · '),
      metrics: [
        ScreeningMetricTile(
          label: 'Telinga Kanan',
          value: '${summary.rightHeardHz.length}/7 Hz',
          sublabel: '250–8000 Hz',
          accentColor: AppColors.rose600,
        ),
        ScreeningMetricTile(
          label: 'Telinga Kiri',
          value: '${summary.leftHeardHz.length}/7 Hz',
          sublabel: '250–8000 Hz',
          accentColor: AppColors.navy700,
        ),
        ScreeningMetricTile(
          label: 'Keseimbangan',
          value: summary.asymmetricAlert ? 'Asimetris' : 'Seimbang',
          sublabel: summary.asymmetricAlert
              ? 'Beda ≥12 dB rel'
              : 'Kiri-kanan seimbang',
          accentColor: summary.asymmetricAlert
              ? AppColors.triageRed
              : AppColors.triageGreen,
        ),
      ],
      chart: AudiogramCurveChart(
        frequenciesHz: hearingFrequenciesHz,
        rightRelDb: summary.rightThresholdRelDb,
        leftRelDb: summary.leftThresholdRelDb,
      ),
      interpretation: interp,
      whenToSeeDoctor: 'Periksakan ke tenaga kesehatan bila pendengaran turun mendadak atau hanya di satu sisi, telinga nyeri/keluar cairan, atau Anda tetap sulit memahami percakapan. Tes ini tidak bisa memastikan pendengaran Anda normal.',
      shareableSummary:
          'BantuSehat · Tes Nada Pendengaran (Perkiraan Awal)\n'
          'Kanan: ${summary.rightHeardHz.length}/7 Hz | Kiri: ${summary.leftHeardHz.length}/7 Hz | Konsistensi: ${reliabilityCode(effectiveRel)}',
      saving: saving,
      saveError: saveError,
      onRetrySave: onRetrySave,
      onRetake: onRetake,
      appState: appState,
      chatHandoff: EarlyDetectionChatHandoff(
        instrumentTab: 'hearing_screening',
        instrumentLabel: 'Tes Nada Pendengaran',
        summary:
            'Kanan ${summary.rightHeardHz.length}/7 Hz · Kiri ${summary.leftHeardHz.length}/7 Hz · Beda kiri-kanan: ${summary.asymmetricAlert ? 'Ya' : 'Tidak'}',
        measurementId: measurementId,
      ),
    );
  }
}
