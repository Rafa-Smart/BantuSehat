import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';

/// Penjelasan singkat bahwa masuk dengan Google sedang masa demo.
class GoogleDemoNotice extends StatelessWidget {
  const GoogleDemoNotice({super.key});

  static const message =
      'Masuk dengan Google sedang dalam masa demo. Alur daftar dan masuk '
      'dengan Google dapat dilihat pada video demo yang disertakan di berkas '
      'pengumpulan. Untuk mencoba aplikasi, silakan masuk dengan email dan '
      'kata sandi.';

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    child: Container(
      key: const Key('google-demo-notice'),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppColors.sky100.withValues(alpha: 0.7),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.sky200),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Icon(
            Icons.info_outline_rounded,
            size: 18,
            color: AppColors.navy700,
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              message,
              style: AppTypography.caption.copyWith(
                color: AppColors.textBody,
                height: 1.4,
              ),
            ),
          ),
        ],
      ),
    ),
  );
}
