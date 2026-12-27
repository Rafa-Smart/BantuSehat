import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/entities/lab_entity.dart';
import '../../domain/entities/skin_entity.dart';

class ScannerBiomarkerTile extends StatelessWidget {
  final LabBiomarkerEntity biomarker;

  const ScannerBiomarkerTile({super.key, required this.biomarker});

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final b = biomarker;
    final referenceLabel = switch (b.referenceSource) {
      'report' => 'Rentang rujukan pada laporan',
      'standard' => 'Rentang rujukan bawaan aplikasi',
      _ => 'Nilai rujukan',
    };
    final referenceRange = b.refLow == null && b.refHigh == null
        ? 'Batas normal tidak tercantum pada dokumen; tanyakan ke dokter atau laboratorium.'
        : '$referenceLabel: ${b.refLow?.toString() ?? 'batas bawah tidak tercantum'} – ${b.refHigh?.toString() ?? 'batas atas tidak tercantum'}${b.unit.isEmpty ? '' : ' ${b.unit}'}';
    final statusColor = highContrast
        ? AppColors.textMain
        : switch (b.status) {
            BiomarkerStatus.low => const Color(0xFF8C6218),
            BiomarkerStatus.high => const Color(0xFF9B4D1A),
            BiomarkerStatus.panic => const Color(0xFFB32B3C),
            _ => const Color(0xFF28704E),
          };
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: FrostedGlassCard(
        useRepaintBoundary: false,
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(b.testName, style: AppTypography.titleMedium),
            if (b.description case final description?)
              Text(description, style: AppTypography.bodySmall),
            const SizedBox(height: 12),
            Wrap(
              spacing: 12,
              runSpacing: 8,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                Text('${b.value} ${b.unit}', style: AppTypography.titleLarge),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 5,
                  ),
                  decoration: BoxDecoration(
                    color: highContrast
                        ? Colors.white
                        : statusColor.withValues(alpha: 0.08),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(
                      color: statusColor,
                      width: highContrast ? 1.5 : 1,
                    ),
                  ),
                  child: Text(
                    b.status == BiomarkerStatus.normal
                        ? 'Dalam rentang rujukan'
                        : b.status.label,
                    style: AppTypography.bodySmall.copyWith(
                      color: statusColor,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Text(
              referenceRange,
              style: AppTypography.bodySmall.copyWith(
                color: highContrast ? AppColors.textMain : null,
                height: 1.5,
              ),
            ),
            if (b.loincCode.trim().isNotEmpty) ...[
              const SizedBox(height: 4),
              Text('LOINC: ${b.loincCode}', style: AppTypography.caption),
            ],
          ],
        ),
      ),
    );
  }
}

class ScannerAbcdeCard extends StatelessWidget {
  final AbcdeCriteriaEntity abcde;

  const ScannerAbcdeCard({super.key, required this.abcde});

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final findingsColor = highContrast
        ? AppColors.textMain
        : abcde.isHighSuspicion
        ? AppColors.rose500
        : AppColors.triageGreen;
    return FrostedGlassCard(
      child: Column(
        children: [
          _AbcdeRow(
            label: 'A - Asymmetry (Asimetris)',
            isTrue: abcde.asymmetry,
          ),
          _AbcdeRow(
            label: 'B - Border Irregularity (Tepi Tidak Beraturan)',
            isTrue: abcde.borderIrregularity,
          ),
          _AbcdeRow(
            label: 'C - Color Variegation (Warna Bervariasi)',
            isTrue: abcde.colorVariegation,
          ),
          _AbcdeRow(
            label: 'D - Diameter > 6mm (perlu skala)',
            isTrue: abcde.diameterGreaterThan6mm,
          ),
          _AbcdeRow(
            label: 'E - Berubah dari waktu ke waktu (riwayat)',
            isTrue: abcde.evolving,
          ),
          Divider(
            color: highContrast ? AppColors.textMain : AppColors.sky200,
            height: 20,
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      'Temuan visual terdeteksi',
                      style: AppTypography.bodyMedium.copyWith(
                        color: AppColors.textMain,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 5,
                    ),
                    decoration: BoxDecoration(
                      color: highContrast
                          ? Colors.white
                          : findingsColor.withValues(alpha: 0.1),
                      borderRadius: BorderRadius.circular(999),
                      border: highContrast
                          ? Border.all(color: findingsColor, width: 1.5)
                          : null,
                    ),
                    child: Text(
                      '${abcde.positiveVisualFindings}',
                      style: TextStyle(
                        color: findingsColor,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 5),
              Text(
                'Kriteria yang belum diketahui tidak dihitung sebagai negatif.',
                style: AppTypography.bodySmall.copyWith(
                  color: highContrast
                      ? AppColors.textMain
                      : AppColors.textMuted,
                  height: 1.4,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _AbcdeRow extends StatelessWidget {
  final String label;
  final bool? isTrue;

  const _AbcdeRow({required this.label, required this.isTrue});

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final statusText = isTrue == null
        ? 'Belum diketahui'
        : isTrue!
        ? 'Terdeteksi'
        : 'Tidak terdeteksi';
    final statusColor = highContrast
        ? AppColors.textMain
        : isTrue == true
        ? AppColors.rose500
        : AppColors.textMuted;
    final labelWidget = Text(
      label,
      style: TextStyle(
        color: highContrast ? AppColors.textMain : AppColors.textMuted,
        fontSize: 12,
      ),
    );
    final statusWidget = Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
      decoration: BoxDecoration(
        color: highContrast || isTrue == null
            ? Colors.white
            : statusColor.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: statusColor, width: highContrast ? 1.5 : 1),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            isTrue == null
                ? Icons.help_outline_rounded
                : isTrue!
                ? Icons.check_circle_rounded
                : Icons.remove_circle_outline_rounded,
            color: statusColor,
            size: 15,
          ),
          const SizedBox(width: 4),
          Text(
            statusText,
            style: TextStyle(
              color: statusColor,
              fontSize: 12,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Semantics(
        label: '$label: $statusText${isTrue == null ? '' : ' oleh model'}',
        child: ExcludeSemantics(
          child: LayoutBuilder(
            builder: (context, constraints) {
              final useStackedLayout =
                  constraints.maxWidth < 340 ||
                  MediaQuery.textScalerOf(context).scale(1) > 1.25;
              if (useStackedLayout) {
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    labelWidget,
                    const SizedBox(height: 6),
                    Align(
                      alignment: Alignment.centerRight,
                      child: statusWidget,
                    ),
                  ],
                );
              }
              return Row(
                children: [
                  Expanded(child: labelWidget),
                  const SizedBox(width: 8),
                  statusWidget,
                ],
              );
            },
          ),
        ),
      ),
    );
  }
}

class ScannerProbabilityBar extends StatelessWidget {
  final HamClassProbabilityEntity probability;

  const ScannerProbabilityBar({super.key, required this.probability});

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final p = probability;
    return Container(
      margin: const EdgeInsets.only(bottom: 6),
      child: FrostedGlassCard(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Text(
                    '${p.label} (${p.classCode.toUpperCase()})',
                    style: const TextStyle(
                      color: AppColors.textMain,
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                Text(
                  p.percentageText,
                  style:
                      const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                      ).copyWith(
                        color: highContrast
                            ? AppColors.navy800
                            : AppColors.sky500,
                      ),
                ),
              ],
            ),
            const SizedBox(height: 6),
            ExcludeSemantics(
              child: ClipRRect(
                borderRadius: BorderRadius.circular(4),
                child: LinearProgressIndicator(
                  value: p.probability,
                  backgroundColor: highContrast
                      ? AppColors.surfaceSoft
                      : AppColors.sky200,
                  color: highContrast ? AppColors.textMain : AppColors.sky500,
                  minHeight: 6,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class ScannerFirstAidItem extends StatelessWidget {
  final String instruction;
  final bool recommended;

  const ScannerFirstAidItem({
    super.key,
    required this.instruction,
    required this.recommended,
  });

  @override
  Widget build(BuildContext context) {
    final color = recommended ? AppColors.kemenkesGreen : AppColors.rose500;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.only(top: 2),
            child: Icon(
              recommended
                  ? Icons.check_circle_outline_rounded
                  : Icons.block_rounded,
              color: color,
              size: 18,
            ),
          ),
          const SizedBox(width: 9),
          Expanded(
            child: Text(
              instruction,
              style: AppTypography.bodyMedium.copyWith(
                color: AppColors.textMain,
                height: 1.45,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class ScannerDisclaimerBanner extends StatelessWidget {
  final String message;

  const ScannerDisclaimerBanner({super.key, required this.message});

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: highContrast
            ? Colors.white
            : AppColors.triageYellow.withValues(alpha: 0.13),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: highContrast
              ? AppColors.textMain
              : AppColors.triageYellow.withValues(alpha: 0.55),
          width: highContrast ? 1.5 : 1,
        ),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            Icons.info_outline_rounded,
            color: highContrast ? AppColors.textMain : AppColors.triageYellow,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              message,
              style: const TextStyle(
                color: AppColors.textMain,
                fontSize: 13,
                height: 1.5,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class ScannerLoadingView extends StatelessWidget {
  final String message;

  const ScannerLoadingView({super.key, required this.message});

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    return Semantics(
      liveRegion: true,
      label: message,
      child: ExcludeSemantics(
        child: Center(
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 40),
            child: Column(
              children: [
                ContentSkeleton(layout: SkeletonLayout.document, count: 1),
                const SizedBox(height: 14),
                Text(
                  message,
                  textAlign: TextAlign.center,
                  style: AppTypography.bodySmall.copyWith(
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.textMuted,
                    height: 1.45,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class ScannerErrorCard extends StatelessWidget {
  final String message;
  final VoidCallback? onRetry;

  const ScannerErrorCard({super.key, required this.message, this.onRetry});

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    return Semantics(
      container: true,
      liveRegion: true,
      child: FrostedGlassCard(
        backgroundColor: highContrast
            ? Colors.white
            : AppColors.rose500.withValues(alpha: 0.12),
        borderColor: highContrast
            ? AppColors.textMain
            : AppColors.rose500.withValues(alpha: 0.45),
        borderWidth: highContrast ? 1.5 : 1,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Analisis belum berhasil',
              style: TextStyle(
                color: highContrast ? AppColors.textMain : AppColors.rose500,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 6),
            Text(
              message,
              style: AppTypography.bodySmall.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textBody,
                height: 1.45,
              ),
            ),
            if (onRetry != null) ...[
              const SizedBox(height: 8),
              OutlinedButton.icon(
                onPressed: onRetry,
                icon: const Icon(Icons.refresh_rounded),
                label: const Text('Coba lagi'),
                style: OutlinedButton.styleFrom(
                  foregroundColor: highContrast
                      ? AppColors.textMain
                      : AppColors.navy800,
                  minimumSize: const Size.fromHeight(48),
                  side: BorderSide(
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.navy800,
                    width: highContrast ? 1.5 : 1,
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
