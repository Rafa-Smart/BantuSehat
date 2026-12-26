import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../state/healty_app_state.dart';
import '../../../domain/services/hearing_interpretation.dart';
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
  final HearingConsistency? consistency;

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
    this.consistency,
  });

  @override
  Widget build(BuildContext context) {
    final result = interpretHearing(summary, consistency);
    final right = result.ears[0];
    final left = result.ears[1];
    final status = switch (result.level) {
      HearingLevel.normal => IndicativeStatus.normal,
      HearingLevel.monitor => IndicativeStatus.monitor,
      HearingLevel.consult => IndicativeStatus.consult,
    };
    String levelLabel(HearingLevel l) => switch (l) {
      HearingLevel.normal => 'Baik',
      HearingLevel.monitor => 'Perlu dipantau',
      HearingLevel.consult => 'Perlu diperiksa',
    };
    final relParts = <String>[
      summary.catchTrialsTotal > 0
          ? '${summary.catchTrialsTotal - summary.catchFalsePositives} dari ${summary.catchTrialsTotal} percobaan hening dijawab benar'
          : 'Tidak ada percobaan hening yang muncul',
      if (consistency != null)
        consistency!.consistent
            ? 'Pengulangan 1000 Hz konsisten'
            : 'Pengulangan 1000 Hz berbeda',
      if (!stereoOk) 'Earphone kanan belum dicek',
    ];
    final text = [
      result.headline,
      ...result.ears.map((e) => e.text),
      ...result.notes,
    ].join('\n\n');
    return ScreeningResultCard(
      title: 'Hasil Tes Nada Pendengaran',
      status: status,
      reliability: effectiveRel,
      reliabilityNote: relParts.join(' · '),
      purpose: 'memeriksa apakah kedua telinga masih menangkap bunyi pelan, dari nada rendah sampai tinggi.',
      metrics: [
        ScreeningMetricTile(
          label: 'Telinga Kanan',
          value: levelLabel(right.level),
          sublabel: '${summary.rightHeardHz.length} dari 7 nada terdengar',
          accentColor: AppColors.rose600,
        ),
        ScreeningMetricTile(
          label: 'Telinga Kiri',
          value: levelLabel(left.level),
          sublabel: '${summary.leftHeardHz.length} dari 7 nada terdengar',
          accentColor: AppColors.navy700,
        ),
        ScreeningMetricTile(
          label: 'Kiri dan Kanan',
          value: summary.asymmetricAlert ? 'Berbeda' : 'Seimbang',
          sublabel: summary.asymmetricAlert
              ? 'Ada selisih yang jelas'
              : 'Selisih kecil',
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
      interpretation: text,
      whenToSeeDoctor: 'Periksakan ke dokter THT bila pendengaran turun mendadak, hanya di satu telinga, telinga nyeri atau keluar cairan, atau Anda sering minta orang mengulang ucapan. Tes ini tidak bisa memastikan pendengaran Anda normal.',
      shareableSummary:
          'BantuSehat · Tes Nada Pendengaran\n${result.headline}\n${right.text}\n${left.text}',
      saving: saving,
      saveError: saveError,
      onRetrySave: onRetrySave,
      onRetake: onRetake,
      appState: appState,
      chatHandoff: EarlyDetectionChatHandoff(
        instrumentTab: 'hearing_screening',
        instrumentLabel: 'Tes Nada Pendengaran',
        summary: '${right.text} ${left.text}'.trim(),
        measurementId: measurementId,
      ),
    );
  }
}
