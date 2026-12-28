import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';

/// Kartu satu bagian SOAP (S/O/A/P): garis aksen warna di kiri, kepala berisi
/// huruf bagian, judul, keterangan, dan aksi di kanan, lalu isi bagian di bawahnya.
class SoapSectionCard extends StatelessWidget {
  const SoapSectionCard({
    super.key,
    required this.code,
    required this.title,
    required this.description,
    required this.color,
    required this.children,
    this.trailing,
  });

  final String code;
  final String title;
  final String description;
  final Color color;
  final Widget? trailing;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final accent = highContrast ? AppColors.textMain : color;
    final radius = BorderRadius.circular(20);
    return Container(
      decoration: BoxDecoration(
        color: AppColors.surfacePure,
        borderRadius: radius,
        border: Border.all(
          color: highContrast ? AppColors.textMain : AppColors.sky200,
          width: highContrast ? 1.5 : 1,
        ),
        boxShadow: highContrast
            ? const []
            : const [
                BoxShadow(
                  color: Color(0x0A155365),
                  blurRadius: 14,
                  offset: Offset(0, 4),
                ),
              ],
      ),
      child: ClipRRect(
        borderRadius: radius,
        child: IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              ColoredBox(color: accent, child: const SizedBox(width: 5)),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(14, 14, 10, 16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _Header(
                        code: code,
                        title: title,
                        description: description,
                        accent: accent,
                        highContrast: highContrast,
                        trailing: trailing,
                      ),
                      const SizedBox(height: 10),
                      Divider(
                        height: 1,
                        color: highContrast
                            ? AppColors.textMain
                            : AppColors.sky200,
                      ),
                      const SizedBox(height: 12),
                      ...children,
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Header extends StatelessWidget {
  const _Header({
    required this.code,
    required this.title,
    required this.description,
    required this.accent,
    required this.highContrast,
    required this.trailing,
  });

  final String code;
  final String title;
  final String description;
  final Color accent;
  final bool highContrast;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Container(
        width: 40,
        height: 40,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: highContrast ? Colors.white : accent.withValues(alpha: 0.12),
          borderRadius: BorderRadius.circular(12),
          border: highContrast ? Border.all(color: accent, width: 1.5) : null,
        ),
        child: Text(
          code,
          style: AppTypography.titleMedium.copyWith(
            color: accent,
            fontWeight: FontWeight.w900,
          ),
        ),
      ),
      const SizedBox(width: 12),
      Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Semantics(
              header: true,
              child: Text(
                title,
                style: AppTypography.titleMedium.copyWith(
                  fontSize: 16,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ),
            const SizedBox(height: 1),
            Text(
              description,
              style: AppTypography.caption.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
              ),
            ),
          ],
        ),
      ),
      ?trailing,
    ],
  );
}
