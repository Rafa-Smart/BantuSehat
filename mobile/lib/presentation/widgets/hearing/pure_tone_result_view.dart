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
          ? 'Konsistensi respons: ${summary.catchTrialsTotal - summary.catchFalsePositives}/${summary.catchTrialsTotal} catch trial tepat'
          : 'Skala relatif tidak terkalibrasi (bukan dB HL)',
      if (!stereoOk) 'Cek stereo kanan belum terverifikasi',
    ];
    // Teks identik dengan pure-tone-result-view.tsx (web).
    final interp =
        '${summarizeHearingOutcome(rightHeardHz: summary.rightHeardHz, leftHeardHz: summary.leftHeardHz, asymmetricAlert: summary.asymmetricAlert)} '
        'Hasil relatif; bukan audiometri. Kanan: ${summary.rightHeardHz.isEmpty ? 'tidak ada' : '${summary.rightHeardHz.join(', ')} Hz'} · '
        'Kiri: ${summary.leftHeardHz.isEmpty ? 'tidak ada' : '${summary.leftHeardHz.join(', ')} Hz'}.';

    return ScreeningResultCard(
      title: 'Hasil Indikatif Skrining Pendengaran',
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
              : 'Simetris relatif',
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
      whenToSeeDoctor: 'Minta pemeriksaan tenaga kesehatan bila pendengaran turun mendadak/asimetris, ada nyeri/cairan, atau Anda tetap kesulitan memahami percakapan. Tes ini tidak menyingkirkan gangguan pendengaran.',
      shareableSummary:
          'BantuSehat · Skrining Pendengaran Hughson-Westlake (Indikatif)\n'
          'Kanan: ${summary.rightHeardHz.length}/7 Hz | Kiri: ${summary.leftHeardHz.length}/7 Hz | Reliabilitas: ${reliabilityCode(effectiveRel)}',
      saving: saving,
      saveError: saveError,
      onRetrySave: onRetrySave,
      onRetake: onRetake,
      appState: appState,
      chatHandoff: EarlyDetectionChatHandoff(
        instrumentTab: 'hearing_screening',
        instrumentLabel: 'Skrining Pendengaran Nada Murni (HW)',
        summary:
            'Kanan ${summary.rightHeardHz.length}/7 Hz · Kiri ${summary.leftHeardHz.length}/7 Hz · Asimetri: ${summary.asymmetricAlert ? 'Ya' : 'Tidak'}',
        measurementId: measurementId,
      ),
    );
  }
}
