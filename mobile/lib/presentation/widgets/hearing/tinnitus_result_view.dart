import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../state/healty_app_state.dart';
import '../../../domain/services/thi_questionnaire.dart';
import '../screening_charts.dart';
import '../screening_flow_shell.dart';

/// Kartu hasil tinnitus & THI-25; setara `tinnitus-result-view.tsx` (web).
class TinnitusResultView extends StatelessWidget {
  final ThiEvaluation eval;
  final bool hasTinnitus;
  final String tinnitusEar;
  final int tinnitusPitchHz;
  final bool saving;
  final String? saveError;
  final String? measurementId;
  final VoidCallback onRetrySave;
  final VoidCallback onRetake;
  final HealtyAppState appState;

  const TinnitusResultView({
    super.key,
    required this.eval,
    required this.hasTinnitus,
    required this.tinnitusEar,
    required this.tinnitusPitchHz,
    required this.saving,
    required this.saveError,
    required this.measurementId,
    required this.onRetrySave,
    required this.onRetake,
    required this.appState,
  });

  @override
  Widget build(BuildContext context) {
    final status = (!hasTinnitus || eval.grade <= 1)
        ? IndicativeStatus.normal
        : eval.grade == 2
        ? IndicativeStatus.monitor
        : IndicativeStatus.consult;
    final earLabel = tinnitusEar == 'right'
        ? 'Kanan'
        : (tinnitusEar == 'left' ? 'Kiri' : 'Keduanya');
    final interp = !hasTinnitus
        ? 'Anda melaporkan telinga tidak berdenging (tinnitus). Bila suatu saat muncul dengingan yang menetap atau mendadak, periksakan lebih lanjut.'
        : 'Telinga berdenging dicatat pada telinga $earLabel dengan perkiraan nada $tinnitusPitchHz Hz. Skor dampak (THI-25): ${eval.totalScore}/100 (${eval.gradeLabel}). ${eval.summary}';

    return ScreeningResultCard(
      title: 'Hasil Tes Telinga Berdenging (Tinnitus)',
      status: status,
      reliability: ReliabilityGrade.high,
      reliabilityNote: hasTinnitus
          ? '25/25 pertanyaan terjawab (THI-25 FKUI-RSCM)'
          : 'Anda tidak melaporkan dengingan',
      metrics: [
        ScreeningMetricTile(
          label: 'Telinga Berdenging',
          value: hasTinnitus ? 'Ada ($earLabel)' : 'Tidak Ada',
          sublabel: hasTinnitus
              ? 'Nada ~$tinnitusPitchHz Hz'
              : 'Tidak ada keluhan',
          accentColor: status == IndicativeStatus.normal
              ? AppColors.kemenkesGreen
              : status == IndicativeStatus.monitor
              ? AppColors.amber600
              : AppColors.triageRed,
        ),
        ScreeningMetricTile(
          label: 'Skor Dampak (THI-25)',
          value: hasTinnitus ? '${eval.totalScore}/100' : '0/100',
          sublabel: hasTinnitus ? eval.gradeLabel : 'Tidak ada dampak',
        ),
      ],
      chart: hasTinnitus
          ? BarComparisonChart(
              title: 'Skor per Bagian (Aktivitas · Perasaan · Reaksi Berat)',
              items: [
                BarChartItem(
                  label: 'Aktivitas Sehari-hari (11 pertanyaan)',
                  value: eval.functionalScore.toDouble(),
                  maxValue: 44,
                  valueText: '${eval.functionalScore}/44',
                  color: AppColors.sky600,
                ),
                BarChartItem(
                  label: 'Perasaan (9 pertanyaan)',
                  value: eval.emotionalScore.toDouble(),
                  maxValue: 36,
                  valueText: '${eval.emotionalScore}/36',
                  color: AppColors.teal700,
                ),
                BarChartItem(
                  label: 'Reaksi Berat (5 pertanyaan)',
                  value: eval.catastrophicScore.toDouble(),
                  maxValue: 20,
                  valueText: '${eval.catastrophicScore}/20',
                  color: AppColors.rose600,
                ),
              ],
            )
          : null,
      interpretation: interp,
      whenToSeeDoctor: 'Segera periksakan ke dokter THT (telinga, hidung, tenggorok) bila dengingan hanya di satu telinga, berdenyut mengikuti detak nadi, atau disertai pendengaran menurun dan pusing berputar.',
      shareableSummary: hasTinnitus
          ? 'BantuSehat · Tes telinga berdenging (THI-25): ${eval.totalScore}/100 (${eval.gradeLabel}), ~$tinnitusPitchHz Hz, sisi $earLabel.'
          : 'BantuSehat · Tes telinga berdenging: tidak ada keluhan.',
      saving: saving,
      saveError: saveError,
      onRetrySave: onRetrySave,
      onRetake: onRetake,
      appState: appState,
      chatHandoff: EarlyDetectionChatHandoff(
        instrumentTab: 'tinnitus_screening',
        instrumentLabel: 'Tes Telinga Berdenging (THI-25)',
        summary: hasTinnitus
            ? '~$tinnitusPitchHz Hz ($earLabel) · THI-25 ${eval.totalScore}/100 (${eval.gradeLabel})'
            : 'Tidak ada dengingan',
        measurementId: measurementId,
      ),
    );
  }
}
