import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';

/// Penjelasan singkat bahwa masuk dan daftar dibatasi selama masa lomba.
class GoogleDemoNotice extends StatelessWidget {
  const GoogleDemoNotice({super.key});

  static const message =
      'Saat ini karena masih mode lomba, tidak ada yang bisa masuk kecuali '
      'akun admin, dokter, dan pasien yang sudah disediakan di Catatan '
      'untuk Dewan Juri (silakan dewan juri cek catatannya), dan bagi juri '
      'yang mau lihat alur login, register, dan lupa sandi bisa lihat video '
      'demo aplikasi saya bagian alur login 3 POV. Bagi yang lain yang mau '
      'lihat demonya, silakan lihat saja di repo untuk fitur dan '
      'gambar-gambarnya.';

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
