// Unified 4-Stage Clinical Screening Shell for BantuSehat Mobile.
// Provides a consistent Prep -> Practice -> Active -> Visual Result experience
// with reliability badges, non-diagnostic disclosures, clipboard export, and judge methodology sheets.

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../core/di/service_locator.dart';
import '../../domain/entities/chat_result_context.dart';
import '../../domain/entities/soap_save_entities.dart';
import '../../domain/services/indicative_status.dart';
import '../../domain/services/scan_chat_handoff_builder.dart';
import '../../domain/services/early_detection/result_explanation.dart';
import '../state/healty_app_state.dart';
import 'save_to_soap_sheet.dart';
import 'scan_explanation_panel.dart';

export '../../domain/services/indicative_status.dart';

enum ScreeningStage { prepare, practice, active, result }

enum ReliabilityGrade { high, medium, low }

/// Rujukan hasil deteksi dini ke Chat AI (setara `EarlyDetectionChatHandoffProp` web).
class EarlyDetectionChatHandoff {
  final String instrumentTab;
  final String instrumentLabel;
  final String summary;
  final String? measurementId;

  const EarlyDetectionChatHandoff({
    required this.instrumentTab,
    required this.instrumentLabel,
    required this.summary,
    this.measurementId,
  });
}

class ScreeningMetricTile {
  final String label;
  final String value;
  final String? sublabel;
  final Color? accentColor;

  const ScreeningMetricTile({
    required this.label,
    required this.value,
    this.sublabel,
    this.accentColor,
  });
}

String reliabilityLabel(ReliabilityGrade grade) => switch (grade) {
  ReliabilityGrade.high => 'Keandalan hasil baik',
  ReliabilityGrade.medium => 'Keandalan hasil sedang',
  ReliabilityGrade.low => 'Keandalan hasil rendah',
};

String reliabilityCode(ReliabilityGrade grade) => switch (grade) {
  ReliabilityGrade.high => 'high',
  ReliabilityGrade.medium => 'medium',
  ReliabilityGrade.low => 'low',
};

Color reliabilityColor(ReliabilityGrade grade) => switch (grade) {
  ReliabilityGrade.high => AppColors.triageGreen,
  ReliabilityGrade.medium => AppColors.triageYellow,
  ReliabilityGrade.low => AppColors.triageRed,
};

Color statusColor(IndicativeStatus status) => switch (status) {
  IndicativeStatus.normal => AppColors.triageGreen,
  IndicativeStatus.monitor => AppColors.triageYellow,
  IndicativeStatus.consult => AppColors.triageRed,
};

Color statusBgColor(IndicativeStatus status) => switch (status) {
  IndicativeStatus.normal => const Color(0xFFECFDF5),
  IndicativeStatus.monitor => const Color(0xFFFFFBEB),
  IndicativeStatus.consult => const Color(0xFFFFF1F2),
};

String statusBadgeText(IndicativeStatus status) => switch (status) {
  IndicativeStatus.normal => 'Tidak ada tanda pada tes ini',
  IndicativeStatus.monitor => 'Ulangi atau pantau hasil',
  IndicativeStatus.consult => 'Sebaiknya periksa langsung',
};

IconData statusIcon(IndicativeStatus status) => switch (status) {
  IndicativeStatus.normal => Icons.verified_rounded,
  IndicativeStatus.monitor => Icons.info_outline_rounded,
  IndicativeStatus.consult => Icons.medical_information_rounded,
};

class ScreeningStageStepper extends StatelessWidget {
  final ScreeningStage current;
  final bool includePractice;

  const ScreeningStageStepper({
    super.key,
    required this.current,
    this.includePractice = true,
  });

  @override
  Widget build(BuildContext context) {
    final steps = includePractice
        ? const [
            (ScreeningStage.prepare, 'Siap'),
            (ScreeningStage.practice, 'Latihan'),
            (ScreeningStage.active, 'Tes'),
            (ScreeningStage.result, 'Hasil'),
          ]
        : const [
            (ScreeningStage.prepare, 'Siap'),
            (ScreeningStage.active, 'Tes'),
            (ScreeningStage.result, 'Hasil'),
          ];
    final currentIdx = steps.indexWhere((s) => s.$1 == current);

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.92),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.sky200),
      ),
      child: Row(
        children: [
          for (var i = 0; i < steps.length; i++) ...[
            _StepPill(
              index: i + 1,
              label: steps[i].$2,
              active: i == currentIdx,
              done: i < currentIdx,
            ),
            if (i + 1 < steps.length)
              Expanded(
                child: Container(
                  height: 2,
                  margin: const EdgeInsets.symmetric(horizontal: 4),
                  color: i < currentIdx ? AppColors.sky600 : AppColors.sky200,
                ),
              ),
          ],
        ],
      ),
    );
  }
}

class _StepPill extends StatelessWidget {
  final int index;
  final String label;
  final bool active;
  final bool done;

  const _StepPill({
    required this.index,
    required this.label,
    required this.active,
    required this.done,
  });

  @override
  Widget build(BuildContext context) {
    final bg = active
        ? AppColors.navy800
        : (done ? AppColors.sky600 : AppColors.sky100);
    final fg = active || done ? Colors.white : AppColors.textMuted;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 22,
          height: 22,
          alignment: Alignment.center,
          decoration: BoxDecoration(color: bg, shape: BoxShape.circle),
          child: done
              ? const Icon(Icons.check_rounded, size: 13, color: Colors.white)
              : Text(
                  '$index',
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    color: fg,
                  ),
                ),
        ),
        const SizedBox(width: 4),
        Text(
          label,
          style: TextStyle(
            fontSize: 11.5,
            fontWeight: active ? FontWeight.w700 : FontWeight.w500,
            color: active ? AppColors.navy800 : AppColors.textMuted,
          ),
        ),
      ],
    );
  }
}

class ScreeningPracticeBanner extends StatelessWidget {
  final String message;
  final VoidCallback? onSkip;

  const ScreeningPracticeBanner({
    super.key,
    required this.message,
    this.onSkip,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: AppColors.teal50,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.teal200),
      ),
      child: Row(
        children: [
          const Icon(Icons.school_rounded, color: AppColors.teal700, size: 20),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'MODE LATIHAN (TIDAK DINILAI)',
                  style: AppTypography.caption.copyWith(
                    color: AppColors.teal800,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 0.6,
                  ),
                ),
                Text(
                  message,
                  style: AppTypography.bodySmall.copyWith(
                    color: AppColors.teal800,
                  ),
                ),
              ],
            ),
          ),
          if (onSkip != null)
            TextButton(onPressed: onSkip, child: const Text('Lewati')),
        ],
      ),
    );
  }
}

class ScreeningResultCard extends StatelessWidget {
  final String title;
  final IndicativeStatus status;
  final ReliabilityGrade reliability;
  final String? reliabilityNote;
  final List<ScreeningMetricTile> metrics;
  final Widget? chart;
  final String interpretation;
  final String whenToSeeDoctor;

  /// Untuk apa tes ini (dari panduan tes); dipakai pada penjelasan hasil.
  final String? purpose;
  final String? shareableSummary;
  final bool saving;
  final String? saveError;
  final VoidCallback? onRetrySave;
  final VoidCallback onRetake;
  final VoidCallback? onConsultAi;

  /// Bila diisi bersama [appState], kartu menangani "Konsultasikan ke Chat AI"
  /// dan "Simpan ke Catatan Pemeriksaan (SOAP)" persis seperti `ScreeningResultCard` web.
  final EarlyDetectionChatHandoff? chatHandoff;
  final HealtyAppState? appState;

  const ScreeningResultCard({
    super.key,
    required this.title,
    required this.status,
    required this.reliability,
    this.reliabilityNote,
    required this.metrics,
    this.chart,
    required this.interpretation,
    required this.whenToSeeDoctor,
    this.purpose,
    this.shareableSummary,
    this.saving = false,
    this.saveError,
    this.onRetrySave,
    required this.onRetake,
    this.onConsultAi,
    this.chatHandoff,
    this.appState,
  });

  bool get _handlesHandoff => chatHandoff != null && appState != null;

  /// Sama dengan `useScreeningResultActions.handleConsultAi` di web: perbarui jurnal,
  /// kirim rujukan baku "Rujukan Deteksi Dini", lampirkan konteks hasil, buka Chat.
  void _consultAi(BuildContext context) {
    final handoff = chatHandoff!;
    final state = appState!;
    final id = handoff.measurementId;
    state.attachScanToJourney(
      tab: handoff.instrumentTab,
      label: handoff.summary.length > 280
          ? handoff.summary.substring(0, 280)
          : handoff.summary,
      recordId: id,
    );
    ServiceLocator.scanChatHandoffController().write(
      ScanChatHandoffBuilder.earlyDetection(
        instrumentLabel: handoff.instrumentLabel,
        summary: handoff.summary,
        status: statusBadgeText(status),
        reliability: reliabilityLabel(reliability),
        measurementId: id,
      ),
    );
    state.setChatResultContext(
      ChatResultContext.of(
        handoff.instrumentLabel,
        SoapSources(measurementRecordIds: [?id]),
      ),
    );
    state.setTabIndex(1);
    Navigator.of(context).popUntil((route) => route.isFirst);
  }

  @override
  Widget build(BuildContext context) {
    final sColor = statusColor(status);
    final sBg = statusBgColor(status);
    final rColor = reliabilityColor(reliability);

    return FrostedGlassCard(
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: sBg,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: sColor.withValues(alpha: 0.35)),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(statusIcon(status), color: sColor, size: 28),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        statusBadgeText(status),
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w800,
                          color: sColor,
                          letterSpacing: 0.3,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(title, style: AppTypography.titleLarge),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 5,
                ),
                decoration: BoxDecoration(
                  color: rColor.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: rColor.withValues(alpha: 0.35)),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.verified_user_outlined, size: 14, color: rColor),
                    const SizedBox(width: 5),
                    Text(
                      reliabilityLabel(reliability),
                      style: TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                        color: rColor,
                      ),
                    ),
                  ],
                ),
              ),
              if (reliabilityNote != null) ...[
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    reliabilityNote!,
                    style: AppTypography.caption,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ],
            ],
          ),
          if (metrics.isNotEmpty) ...[
            const SizedBox(height: 14),
            Wrap(
              spacing: 10,
              runSpacing: 10,
              children: [
                for (final m in metrics)
                  Container(
                    constraints: const BoxConstraints(minWidth: 118),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 10,
                    ),
                    decoration: BoxDecoration(
                      color: AppColors.surfaceOff,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: AppColors.sky200),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(m.label, style: AppTypography.caption),
                        const SizedBox(height: 2),
                        Text(
                          m.value,
                          style: AppTypography.titleLarge.copyWith(
                            color: m.accentColor ?? AppColors.navy800,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        if (m.sublabel != null)
                          Text(m.sublabel!, style: AppTypography.bodySmall),
                      ],
                    ),
                  ),
              ],
            ),
          ],
          if (chart != null) ...[const SizedBox(height: 16), chart!],
          const SizedBox(height: 14),
          Text('Arti Hasil Anda', style: AppTypography.titleMedium),
          const SizedBox(height: 4),
          Text(interpretation, style: AppTypography.bodyMedium),
          ScanExplanationPanel(
            explanation: buildScreeningExplanation(
              title: title,
              status: status,
              reliability: switch (reliability) {
                ReliabilityGrade.high => ExplanationReliability.high,
                ReliabilityGrade.medium => ExplanationReliability.medium,
                ReliabilityGrade.low => ExplanationReliability.low,
              },
              metrics: [
                for (final m in metrics)
                  (label: m.label, value: m.value, sublabel: m.sublabel),
              ],
              purpose: purpose,
            ),
          ),
          const SizedBox(height: 4),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: AppColors.sky100.withValues(alpha: 0.7),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Icon(
                  Icons.local_hospital_outlined,
                  size: 18,
                  color: AppColors.navy800,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Kapan Harus ke Dokter',
                        style: AppTypography.caption.copyWith(
                          color: AppColors.navy800,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(whenToSeeDoctor, style: AppTypography.bodySmall),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 10),
          if (saving)
            const SkeletonAction()
          else if (saveError != null)
            Row(
              children: [
                Expanded(
                  child: Text(
                    saveError!,
                    style: AppTypography.caption.copyWith(
                      color: AppColors.triageRed,
                    ),
                  ),
                ),
                if (onRetrySave != null)
                  TextButton.icon(
                    onPressed: onRetrySave,
                    icon: const Icon(Icons.cloud_upload_outlined, size: 16),
                    label: const Text('Simpan Ulang'),
                  ),
              ],
            )
          else
            Row(
              children: [
                const Icon(
                  Icons.cloud_done_outlined,
                  size: 15,
                  color: AppColors.triageGreen,
                ),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    'Tersimpan otomatis ke riwayat dan rekam medis akun Anda.',
                    style: AppTypography.caption.copyWith(
                      color: AppColors.triageGreen,
                    ),
                  ),
                ),
              ],
            ),
          const SizedBox(height: 14),
          if (_handlesHandoff &&
              (chatHandoff!.measurementId ?? '').isNotEmpty) ...[
            SizedBox(
              width: double.infinity,
              child: SaveToSoapButton(
                secondary: true,
                label: 'Simpan ke Catatan Pemeriksaan (SOAP)',
                sources: SoapSources(
                  measurementRecordIds: [chatHandoff!.measurementId!],
                ),
                onSaved: appState!.linkSoapRecordToJourney,
                onOpenRecord: (id) =>
                    openSavedSoapInApp(context, appState!, id),
              ),
            ),
            const SizedBox(height: 10),
          ],
          if (_handlesHandoff || onConsultAi != null) ...[
            SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                onPressed: _handlesHandoff
                    ? () => _consultAi(context)
                    : onConsultAi,
                style: FilledButton.styleFrom(
                  backgroundColor: AppColors.teal700,
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 12),
                ),
                icon: const Icon(Icons.chat_bubble_outline_rounded, size: 18),
                label: const Text('Konsultasikan Hasil Ini ke Chat AI'),
              ),
            ),
            const SizedBox(height: 10),
          ],
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: onRetake,
                  icon: const Icon(Icons.replay_rounded, size: 18),
                  label: const Text('Ulangi Tes'),
                ),
              ),
              if (shareableSummary != null) ...[
                const SizedBox(width: 10),
                Expanded(
                  child: FilledButton.icon(
                    onPressed: () {
                      Clipboard.setData(ClipboardData(text: shareableSummary!));
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text(
                            'Ringkasan hasil disalin ke clipboard.',
                          ),
                        ),
                      );
                    },
                    icon: const Icon(Icons.copy_rounded, size: 18),
                    label: const Text('Salin Ringkasan'),
                  ),
                ),
              ],
            ],
          ),
          const SizedBox(height: 10),
          Text(
            'Hasil tes mandiri ini perkiraan awal, bukan diagnosis, dan tidak menggantikan pemeriksaan dokter atau alat medis di klinik.',
            style: AppTypography.caption,
          ),
        ],
      ),
    );
  }
}
