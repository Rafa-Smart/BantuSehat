import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../domain/services/vision_suite_service.dart';
import '../../state/healty_app_state.dart';
import '../screening_flow_shell.dart';

/// Kartu hasil duokrom merah–hijau; setara duochrome-result-view.tsx (web).
class DuochromeResultView extends StatelessWidget {
  final List<String> duoLeftTrials;
  final String? duoMeasurementId;
  final List<String> duoRightTrials;
  final String? saveError;
  final bool saving;
  final VoidCallback onRetrySave;
  final VoidCallback onRetake;
  final HealtyAppState appState;

  const DuochromeResultView({
    super.key,
    required this.duoLeftTrials,
    required this.duoMeasurementId,
    required this.duoRightTrials,
    required this.saveError,
    required this.saving,
    required this.onRetrySave,
    required this.onRetake,
    required this.appState,
  });

  @override
  Widget build(BuildContext context) {
    final rightSum = summarizeDuochromeTrials(
      duoRightTrials.isEmpty ? const ['equal'] : duoRightTrials,
    );
    final leftSum = summarizeDuochromeTrials(
      duoLeftTrials.isEmpty ? const ['equal'] : duoLeftTrials,
    );
    final rPref = duoRightTrials.isEmpty
        ? 'equal'
        : (duoRightTrials.length == 1
              ? duoRightTrials.first
              : rightSum.preference);
    final lPref = duoLeftTrials.isEmpty
        ? 'equal'
        : (duoLeftTrials.length == 1
              ? duoLeftTrials.first
              : leftSum.preference);
    final bothEqual =
        rPref == 'equal' &&
        lPref == 'equal' &&
        rightSum.consistent &&
        leftSum.consistent;
    final status = bothEqual
        ? IndicativeStatus.normal
        : IndicativeStatus.monitor;
    String prefLabel(String p) => switch (p) {
      'red' => 'Merah',
      'green' => 'Hijau',
      _ => 'Seimbang',
    };
    final interp = bothEqual
        ? 'Kedua mata menilai latar merah dan hijau sama jelas secara konsisten, menandakan keseimbangan fokus relatif seimbang pada jarak ini.'
        : 'Terdapat kecenderungan warna pada salah satu atau kedua mata (Ka: ${prefLabel(rPref)}, Ki: ${prefLabel(lPref)}). Merah lebih jelas lazim mengarah pada fokus kurang-koreksi miopia, sedangkan hijau lebih jelas dapat mengarah ke koreksi berlebih. Ini skrining optik non-diagnostik.';
    return ScreeningResultCard(
      title: 'Tugas Keseimbangan Duokrom (Merah–Hijau)',
      status: status,
      reliability: (rightSum.consistent && leftSum.consistent)
          ? ReliabilityGrade.high
          : ReliabilityGrade.medium,
      reliabilityNote: (rightSum.consistent && leftSum.consistent)
          ? 'Konsisten pada percobaan ulang dengan sisi ditukar'
          : 'Kurang dari 2 percobaan per mata atau hasil bervariasi',
      metrics: [
        ScreeningMetricTile(
          label: 'Mata Kanan',
          value: prefLabel(rPref),
          sublabel: '${duoRightTrials.length}/3 percobaan',
          accentColor: rPref == 'equal'
              ? AppColors.kemenkesGreen
              : AppColors.amber600,
        ),
        ScreeningMetricTile(
          label: 'Mata Kiri',
          value: prefLabel(lPref),
          sublabel: '${duoLeftTrials.length}/3 percobaan',
          accentColor: lPref == 'equal'
              ? AppColors.kemenkesGreen
              : AppColors.amber600,
        ),
        ScreeningMetricTile(
          label: 'Konsistensi',
          value: (rightSum.consistent && leftSum.consistent)
              ? 'Konsisten'
              : 'Bervariasi',
          sublabel: 'Pertukaran acak sisi',
        ),
      ],
      interpretation: interp,
      whenToSeeDoctor: 'Konsultasikan ke optometris/dokter mata bila satu warna terus tampak lebih tajam disertai mata cepat lelah atau sakit kepala saat membaca.',
      shareableSummary:
          'Duokrom Merah–Hijau: Ka ${prefLabel(rPref)} · Ki ${prefLabel(lPref)}',
      saving: saving,
      saveError: saveError,
      onRetrySave: onRetrySave,
      onRetake: onRetake,
      appState: appState,
      chatHandoff: EarlyDetectionChatHandoff(
        instrumentTab: 'duochrome_balance',
        instrumentLabel: 'Tes Duokrom (Merah–Hijau)',
        summary: 'Ka ${prefLabel(rPref)} · Ki ${prefLabel(lPref)}',
        measurementId: duoMeasurementId,
      ),
    );
  }
}
