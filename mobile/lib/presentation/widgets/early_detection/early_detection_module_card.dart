import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import 'early_detection_catalog.dart';
import 'screening_evidence_button.dart';

/// Kartu tes: ikon besar berwarna kategori, judul dan tujuan tes terbaca jelas,
/// tombol Mulai di bawah. Sama dengan kartu di web.
class EarlyDetectionModuleCard extends StatelessWidget {
  const EarlyDetectionModuleCard({
    super.key,
    required this.module,
    required this.onTap,
  });

  final EarlyDetectionModule module;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final accent = highContrast ? AppColors.textMain : module.accent;
    final shape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(22),
      side: BorderSide(
        color: highContrast ? AppColors.textMain : AppColors.surfaceLine,
      ),
    );
    return Material(
      color: AppColors.surfacePure,
      shape: shape,
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        customBorder: shape,
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  DecoratedBox(
                    decoration: BoxDecoration(
                      color: accent.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: SizedBox.square(
                      dimension: 52,
                      child: Icon(module.icon, size: 28, color: accent),
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          module.title,
                          style: AppTypography.titleMedium.copyWith(
                            fontSize: 17,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          module.subtitle,
                          style: AppTypography.bodyMedium.copyWith(
                            height: 1.45,
                          ),
                        ),
                      ],
                    ),
                  ),
                  if (module.evidenceTopic != null)
                    ScreeningEvidenceButton(
                      module.evidenceTopic!,
                      moduleTitle: module.title,
                    ),
                ],
              ),
              const SizedBox(height: 14),
              const Divider(height: 1, color: AppColors.surfaceLine),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: Wrap(
                      spacing: 8,
                      runSpacing: 6,
                      children: [
                        _chip(
                          module.badge,
                          accent.withValues(alpha: 0.12),
                          accent,
                        ),
                        _chip(
                          module.duration,
                          AppColors.surfaceSoft,
                          AppColors.textMuted,
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  DecoratedBox(
                    decoration: BoxDecoration(
                      color: AppColors.navy900,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: const Padding(
                      padding: EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 8,
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            'Mulai tes',
                            style: TextStyle(
                              color: Colors.white,
                              fontWeight: FontWeight.w800,
                              fontSize: 13,
                            ),
                          ),
                          SizedBox(width: 6),
                          Icon(
                            Icons.arrow_forward_rounded,
                            size: 15,
                            color: Colors.white,
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _chip(String label, Color background, Color foreground) =>
      DecoratedBox(
        decoration: BoxDecoration(
          color: background,
          borderRadius: BorderRadius.circular(999),
        ),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
          child: Text(
            label,
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w700,
              color: foreground,
            ),
          ),
        ),
      );
}
