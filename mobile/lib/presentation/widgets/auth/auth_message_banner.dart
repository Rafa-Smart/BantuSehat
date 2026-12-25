import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';

enum AuthMessageKind { error, notice }

/// Banner galat/info di atas tombol kirim; dibaca pembaca layar secara langsung.
class AuthMessageBanner extends StatelessWidget {
  final AuthMessageKind kind;
  final String message;

  const AuthMessageBanner({
    super.key,
    required this.kind,
    required this.message,
  });

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final isError = kind == AuthMessageKind.error;
    final background = highContrast
        ? Colors.white
        : isError
        ? const Color(0xFFFFEEEE)
        : AppColors.sky100;
    final border = highContrast
        ? AppColors.textMain
        : isError
        ? const Color(0xFFF3CACA)
        : AppColors.sky200;
    final foreground = highContrast
        ? AppColors.textMain
        : isError
        ? const Color(0xFF9B3333)
        : AppColors.navy800;
    return Semantics(
      liveRegion: true,
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: background,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: border, width: highContrast ? 1.5 : 1),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(
              isError
                  ? Icons.error_outline_rounded
                  : Icons.mark_email_read_outlined,
              size: 19,
              color: foreground,
            ),
            const SizedBox(width: 9),
            Expanded(
              child: Text(
                message,
                style: AppTypography.bodySmall.copyWith(
                  color: isError ? foreground : AppColors.textMain,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
