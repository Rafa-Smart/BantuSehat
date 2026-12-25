import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';

/// Pemisah "atau" antara form email dan masuk dengan Google.
class AuthOrDivider extends StatelessWidget {
  const AuthOrDivider({super.key});

  @override
  Widget build(BuildContext context) {
    final color = MediaQuery.highContrastOf(context)
        ? AppColors.textMain
        : AppColors.surfaceLine;
    return Row(
      children: [
        Expanded(child: Divider(color: color)),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12),
          child: Text(
            'atau',
            style: AppTypography.caption.copyWith(color: AppColors.textMuted),
          ),
        ),
        Expanded(child: Divider(color: color)),
      ],
    );
  }
}

class AuthGoogleButton extends StatelessWidget {
  final VoidCallback? onPressed;
  const AuthGoogleButton({super.key, required this.onPressed});

  @override
  Widget build(BuildContext context) => OutlinedButton(
    onPressed: onPressed,
    style: OutlinedButton.styleFrom(
      minimumSize: const Size.fromHeight(54),
      foregroundColor: AppColors.navy800,
      backgroundColor: AppColors.surfacePure,
      side: const BorderSide(color: AppColors.surfaceLine),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
    ),
    child: Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        const _GoogleG(),
        const SizedBox(width: 12),
        Flexible(
          child: Text(
            'Lanjutkan dengan Google',
            overflow: TextOverflow.ellipsis,
            style: AppTypography.button.copyWith(
              color: AppColors.navy800,
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
      ],
    ),
  );
}

/// Huruf "G" berwarna Google tanpa aset gambar tambahan.
class _GoogleG extends StatelessWidget {
  const _GoogleG();

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: ShaderMask(
      shaderCallback: (rect) => const LinearGradient(
        colors: [
          Color(0xFF4285F4),
          Color(0xFF34A853),
          Color(0xFFFBBC05),
          Color(0xFFEA4335),
        ],
        stops: [.15, .4, .65, .9],
      ).createShader(rect),
      blendMode: BlendMode.srcIn,
      child: const Text(
        'G',
        style: TextStyle(
          fontSize: 22,
          fontWeight: FontWeight.w900,
          color: Colors.white,
          height: 1,
        ),
      ),
    ),
  );
}
